import { cpus, hostname, totalmem } from 'node:os'

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'

const baseUrl = process.env.CLAIM_API_URL || 'https://localhost:7113'
const userName = process.env.CLAIM_USER || 'adjuster1'
const password = process.env.CLAIM_PASSWORD
const concurrency = Number(process.env.CLAIM_CONCURRENCY || 8)
const durationMs = Number(process.env.CLAIM_DURATION_MS || 10000)
const warmupMs = Number(process.env.CLAIM_WARMUP_MS || 2000)

if (!password) {
  console.error('Set CLAIM_PASSWORD to the adjuster1 password, then run this script again.')
  process.exit(1)
}

async function request(path, token) {
  const headers = { Accept: 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const started = performance.now()
  const response = await fetch(`${baseUrl}${path}`, { headers })
  await response.arrayBuffer()
  return { status: response.status, ms: performance.now() - started }
}

async function login() {
  const response = await fetch(`${baseUrl}/api/Auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ userName, password }),
  })
  const body = await response.json()
  if (!response.ok || !body.token) {
    throw new Error(body.message || `Sign-in failed with status ${response.status}.`)
  }
  return body.token
}

function percentile(sorted, ratio) {
  if (sorted.length === 0) return 0
  const index = Math.min(sorted.length - 1, Math.ceil(sorted.length * ratio) - 1)
  return sorted[index]
}

const token = await login()
const denied = await request('/api/Claims', null)
const sample = await request('/api/Claims', token)
const sampleBody = await fetch(`${baseUrl}/api/Claims`, {
  headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
})
const claims = await sampleBody.json()
const datasetSize = Array.isArray(claims) ? claims.length : 0

const latencies = []
let errors = 0
let requests = 0
const startedAt = performance.now()
let measuring = false

async function worker() {
  while (performance.now() - startedAt < warmupMs + durationMs) {
    const result = await request('/api/Claims', token)
    if (performance.now() - startedAt < warmupMs) continue
    measuring = true
    requests += 1
    if (result.status !== 200) errors += 1
    else latencies.push(result.ms)
  }
}

await Promise.all(Array.from({ length: concurrency }, () => worker()))
const elapsedMs = performance.now() - startedAt - warmupMs
const sorted = [...latencies].sort((left, right) => left - right)
const measuredRequests = requests
const rps = measuredRequests / (elapsedMs / 1000)

console.log(`environment: ${hostname()}, ${cpus().length} CPUs, ${Math.round(totalmem() / 1024 / 1024)} MB RAM, Node ${process.version}`)
console.log(`target: GET ${baseUrl}/api/Claims as ${userName}`)
console.log(`dataset: ${datasetSize} claims returned to this adjuster`)
console.log(`request mix: sign in once, then only GET /api/Claims`)
console.log(`concurrency: ${concurrency}`)
console.log(`warmup: ${warmupMs} ms, measured run: ${Math.round(elapsedMs)} ms`)
console.log(`requests: ${measuredRequests}`)
console.log(`errors: ${errors}`)
console.log(`error rate: ${measuredRequests === 0 ? '0' : ((errors / measuredRequests) * 100).toFixed(2)}%`)
console.log(`requests per second: ${rps.toFixed(2)}`)
console.log(`p50 latency ms: ${percentile(sorted, 0.50).toFixed(2)}`)
console.log(`p95 latency ms: ${percentile(sorted, 0.95).toFixed(2)}`)
console.log(`sample status with token: ${sample.status}`)
console.log(`status with no token: ${denied.status}`)
console.log(`measuring: ${measuring}`)
