export const STATUS_LABELS = {
  Submitted: 'Reported',
  'Pending Documents': 'Waiting for documents',
  Rejected: 'Declined',
}

export function statusLabel(status) {
  return STATUS_LABELS[status] || status
}

export function formatMoney(amount) {
  if (amount === null || amount === undefined || amount === '') return '—'
  return new Intl.NumberFormat('en-RW', {
    style: 'currency',
    currency: 'RWF',
    maximumFractionDigits: 2,
  }).format(Number(amount))
}
