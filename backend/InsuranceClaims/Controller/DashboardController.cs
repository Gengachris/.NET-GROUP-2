
using System.Security.Claims;
using System.Text;
using InsuranceClaims.Data;
using InsuranceClaims.Model;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace InsuranceClaims.Controller
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Administrator,Claims Manager,Branch Manager,Finance Officer,Claims Adjuster")]
    public class DashboardController : ControllerBase
    {
        private const int LateAfterDays = 7;   // ask the group, change here only

        private static readonly string[] OpenStatuses =
        {
            "Submitted", "Under Review", "Under Investigation",
            "Pending Documents", "Pending Approval"
        };

        private readonly InsuranceDbContext _db;

        public DashboardController(InsuranceDbContext db)
        {
            _db = db;
        }

        public class ClaimRow
        {
            public int claimId { get; set; }
            public string claimNumber { get; set; } = "";
            public string status { get; set; } = "";
            public decimal claimAmount { get; set; }
            public decimal? approvedAmount { get; set; }
            public decimal? payableAmount { get; set; }
            public int branchId { get; set; }
            public DateTime lastChange { get; set; }
            public int daysSinceChange { get; set; }
            public bool isOpen { get; set; }
            public bool isLate { get; set; }
            public string waitingOn { get; set; } = "";   // Customer, Office, or empty
        }

        [HttpGet]
        public async Task<IActionResult> Summary(
            [FromQuery] string? status, [FromQuery] int? branchId, [FromQuery] bool? late)
        {
            var rows = await LoadRows(status, branchId, late);

            var byStatus = rows
                .GroupBy(r => r.status)
                .Select(g => new { status = g.Key, count = g.Count() })
                .OrderBy(x => x.status);

            var lateRows = rows.Where(r => r.isLate).ToList();

            object? payments = null;
            if (!User.IsInRole("Claims Adjuster"))   // an adjuster sees no payment report
            {
                var ids = rows.Select(r => r.claimId).ToList();
                var confirmed = await _db.Payments
                    .Where(p => ids.Contains(p.claimId) && p.paymentStatus == "Confirmed")
                    .SumAsync(p => p.paymentAmount);
                var pending = await _db.Payments
                    .Where(p => ids.Contains(p.claimId) && p.paymentStatus == "Pending")
                    .SumAsync(p => p.paymentAmount);
                payments = new { confirmedTotal = confirmed, pendingTotal = pending };
            }

            return Ok(new
            {
                total = rows.Count,
                open = rows.Count(r => r.isOpen),
                lateAfterDays = LateAfterDays,
                byStatus,
                late = new
                {
                    total = lateRows.Count,
                    waitingOnCustomer = lateRows.Count(r => r.waitingOn == "Customer"),
                    waitingOnOffice = lateRows.Count(r => r.waitingOn == "Office")
                },
                payments
            });
        }

        // Same filters, same rows as the summary.
        [HttpGet("csv")]
        public async Task<IActionResult> Csv(
            [FromQuery] string? status, [FromQuery] int? branchId, [FromQuery] bool? late)
        {
            var rows = await LoadRows(status, branchId, late);

            var sb = new StringBuilder();
            sb.AppendLine("claimNumber,status,claimAmount,approvedAmount,payableAmount,branchId,lastChange,daysSinceChange,waitingOn");
            foreach (var r in rows)
            {
                sb.AppendLine(string.Join(",",
                    Esc(r.claimNumber),
                    Esc(r.status),
                    r.claimAmount.ToString("0.00"),
                    r.approvedAmount?.ToString("0.00") ?? "",
                    r.payableAmount?.ToString("0.00") ?? "",
                    r.branchId,
                    r.lastChange.ToString("yyyy-MM-dd HH:mm"),
                    r.daysSinceChange,
                    Esc(r.waitingOn)));
            }

            var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
            return File(bytes, "text/csv", "claims.csv");
        }

        // The role decides which claims a person may see.
        private IQueryable<Claims> ScopedClaims()
        {
            var claims = _db.Claims.AsNoTracking();
            var userId = CurrentUserId();

            if (User.IsInRole("Claims Adjuster"))
            {
                var adjusterIds = _db.Adjusters
                    .Where(a => a.userId == userId)
                    .Select(a => a.adjusterId);
                return claims.Where(c => c.adjusterId != null && adjusterIds.Contains(c.adjusterId.Value));
            }

            if (User.IsInRole("Branch Manager"))
            {
                var branch = _db.Users.Where(u => u.userId == userId).Select(u => u.branchId).FirstOrDefault();
                return claims.Where(c => branch != null && c.branchId == branch);
            }

            return claims;   // Administrator, Claims Manager, Finance Officer
        }

        private async Task<List<ClaimRow>> LoadRows(string? status, int? branchId, bool? late)
        {
            var query = ScopedClaims();
            if (!string.IsNullOrWhiteSpace(status))
                query = query.Where(c => c.status == status);
            if (branchId.HasValue)
                query = query.Where(c => c.branchId == branchId.Value);

            var claims = await query.OrderByDescending(c => c.claimDate).ToListAsync();
            var ids = claims.Select(c => c.claimId).ToList();

            var lastChanges = await _db.ClaimHistory.AsNoTracking()
                .Where(h => ids.Contains(h.claimId))
                .GroupBy(h => h.claimId)
                .Select(g => new { claimId = g.Key, last = g.Max(h => h.changeDate) })
                .ToDictionaryAsync(x => x.claimId, x => x.last);

            var now = DateTime.Now;
            var rows = claims.Select(c =>
            {
                var last = lastChanges.TryGetValue(c.claimId, out var l) ? l : c.claimDate;
                var days = (int)(now - last).TotalDays;
                var isOpen = OpenStatuses.Contains(c.status);
                var isLate = isOpen && days >= LateAfterDays;
                return new ClaimRow
                {
                    claimId = c.claimId,
                    claimNumber = c.claimNumber,
                    status = c.status,
                    claimAmount = c.claimAmount,
                    approvedAmount = c.approvedAmount,
                    payableAmount = c.payableAmount,
                    branchId = c.branchId,
                    lastChange = last,
                    daysSinceChange = days,
                    isOpen = isOpen,
                    isLate = isLate,
                    waitingOn = !isLate ? "" : (c.status == "Pending Documents" ? "Customer" : "Office")
                };
            });

            if (late == true)
                rows = rows.Where(r => r.isLate);

            return rows.ToList();
        }

        private static string Esc(string value)
        {
            if (value.Contains(',') || value.Contains('"') || value.Contains('\n'))
                return "\"" + value.Replace("\"", "\"\"") + "\"";
            return value;
        }

        private int CurrentUserId()
        {
            return int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        }
    }
}