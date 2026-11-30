using System.Collections.Concurrent;
using InsuranceClaims.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace InsuranceClaims.Controller
{
    [Route("api/public/lookup")]
    [ApiController]
    [AllowAnonymous]
    public class PublicLookupController : ControllerBase
    {
        private const int MaxFailures = 5;
        private static readonly TimeSpan Window = TimeSpan.FromMinutes(1);

        // Failed attempt times, per IP address. Kept in memory.
        private static readonly ConcurrentDictionary<string, List<DateTime>> Failures = new();

        private readonly InsuranceDbContext _db;

        public PublicLookupController(InsuranceDbContext db)
        {
            _db = db;
        }

        public class LookupInput
        {
            public string policyNumber { get; set; } = "";
            public string claimNumber { get; set; } = "";
            public string phoneLast4 { get; set; } = "";
        }

        [HttpPost]
        public async Task<IActionResult> Lookup(LookupInput request)
        {
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

            if (IsBlocked(ip))
                return StatusCode(StatusCodes.Status429TooManyRequests,
                    new { message = "Too many failed attempts. Try again in a minute." });

            var policy = request.policyNumber?.Trim() ?? "";
            var claimNo = request.claimNumber?.Trim() ?? "";
            var last4 = new string((request.phoneLast4 ?? "").Where(char.IsDigit).ToArray());

            if (policy.Length == 0 || claimNo.Length == 0 || last4.Length != 4)
            {
                RecordFailure(ip);
                return BadRequest(new { message = "Enter the policy number, the claim number, and the last 4 digits of the phone." });
            }

            var row = await (
                from c in _db.Claims.AsNoTracking()
                join p in _db.PolicyHolders.AsNoTracking() on c.policyHolderId equals p.policyHolderId
                where c.claimNumber == claimNo && p.policyNumber == policy
                select new { c.status, p.phone }
            ).FirstOrDefaultAsync();

            var phoneDigits = new string((row?.phone ?? "").Where(char.IsDigit).ToArray());
            var matches = row != null && phoneDigits.EndsWith(last4);

            if (!matches)
            {
                RecordFailure(ip);
                return NotFound(new { message = "No claim matches those details." });
            }

            return Ok(new { status = row!.status });   // status only
        }

        private static bool IsBlocked(string ip)
        {
            if (!Failures.TryGetValue(ip, out var times))
                return false;
            lock (times)
            {
                var since = DateTime.UtcNow - Window;
                times.RemoveAll(t => t < since);
                return times.Count >= MaxFailures;
            }
        }

        private static void RecordFailure(string ip)
        {
            var times = Failures.GetOrAdd(ip, _ => new List<DateTime>());
            lock (times)
            {
                times.Add(DateTime.UtcNow);
            }
        }
    }
}