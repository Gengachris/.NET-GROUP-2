using System.Security.Claims;
using InsuranceClaims.Data;
using InsuranceClaims.Model;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace InsuranceClaims.Controller
{
    [Route("api/[controller]")]
    [ApiController]
    public class PaymentsController : ControllerBase
    {
        // Change role names here only.
        private const string ReadRoles = "Administrator,Claims Manager,Finance Officer";
        private const string WriteRoles = "Administrator,Finance Officer";

        private readonly InsuranceDbContext _db;

        public PaymentsController(InsuranceDbContext db)
        {
            _db = db;
        }

        public class PaymentInput
        {
            public decimal amount { get; set; }
            public string payeeName { get; set; } = "";
            public string? phone { get; set; }
            public string paymentMethod { get; set; } = "";
        }

        public class PaymentConfirmInput
        {
            public byte[]? rowVersion { get; set; }          // the CLAIM's rowVersion
            public string? transactionReference { get; set; }
        }

        // Payments of one claim, Pending and Confirmed listed separately.
        [HttpGet("claim/{claimId:int}")]
        [Authorize(Roles = ReadRoles)]
        public async Task<IActionResult> ForClaim(int claimId)
        {
            var claim = await _db.Claims.AsNoTracking().FirstOrDefaultAsync(row => row.claimId == claimId);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });

            var rows = await _db.Payments.AsNoTracking()
                .Where(row => row.claimId == claimId)
                .OrderBy(row => row.paymentDate)
                .ToListAsync();

            var pending = rows.Where(row => row.paymentStatus == "Pending").ToList();
            var confirmed = rows.Where(row => row.paymentStatus == "Confirmed").ToList();
            var pendingTotal = pending.Sum(row => row.paymentAmount);
            var confirmedTotal = confirmed.Sum(row => row.paymentAmount);
            var payable = claim.payableAmount ?? 0m;

            return Ok(new
            {
                claim.claimId,
                claim.claimNumber,
                claim.status,
                payableAmount = claim.payableAmount,
                pendingTotal,
                confirmedTotal,
                remaining = payable - pendingTotal - confirmedTotal,
                claim.rowVersion,
                pending = pending.Select(ToItem),
                confirmed = confirmed.Select(ToItem)
            });
        }

        [HttpPost("claim/{claimId:int}")]
        [Authorize(Roles = WriteRoles)]
        public async Task<IActionResult> Record(int claimId, PaymentInput request)
        {
            var amount = decimal.Round(request.amount, 2, MidpointRounding.AwayFromZero);
            if (amount <= 0)
                return BadRequest(new { message = "The amount must be greater than zero." });
            if (string.IsNullOrWhiteSpace(request.payeeName))
                return BadRequest(new { message = "The payee name is required." });
            if (string.IsNullOrWhiteSpace(request.paymentMethod))
                return BadRequest(new { message = "The payment method is required." });
            if (request.phone != null && request.phone.Trim().Length > 50)
                return BadRequest(new { message = "The phone number cannot be longer than 50 characters." });

            // Serializable stops two payments from slipping past the limit together.
            await using var transaction = await _db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);

            var claim = await _db.Claims.FirstOrDefaultAsync(row => row.claimId == claimId);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });
            if (!CanTakePayment(claim.status))
                return BadRequest(new { message = "A payment can only be recorded on an approved or partially paid claim." });
            if (claim.payableAmount is null)
                return BadRequest(new { message = "This claim has no payable amount." });

            var (pending, confirmed) = await Totals(claimId);
            var remaining = claim.payableAmount.Value - pending - confirmed;
            if (amount > remaining)
                return BadRequest(new { message = "The payment is above the payable amount still open: " + remaining.ToString("N2") + "." });

            var row = new Payments
            {
                claimId = claimId,
                paymentDate = DateTime.Now,
                paymentAmount = amount,
                paymentMethod = request.paymentMethod.Trim(),
                paymentStatus = "Pending",
                recordedBy = CurrentUserId(),
                payeeName = request.payeeName.Trim(),
                phone = string.IsNullOrWhiteSpace(request.phone) ? null : request.phone.Trim()
            };
            _db.Payments.Add(row);
            await _db.SaveChangesAsync();
            await transaction.CommitAsync();

            return Ok(ToItem(row));
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = WriteRoles)]
        public async Task<IActionResult> Delete(int id)
        {
            var row = await _db.Payments.FirstOrDefaultAsync(payment => payment.paymentId == id);
            if (row == null)
                return NotFound(new { message = "That payment does not exist." });
            if (row.paymentStatus != "Pending")
                return BadRequest(new { message = "Only a pending payment can be deleted." });

            _db.Payments.Remove(row);
            await _db.SaveChangesAsync();
            return NoContent();
        }

        [HttpPut("{id:int}/confirm")]
        [Authorize(Roles = WriteRoles)]
        public async Task<IActionResult> Confirm(int id, PaymentConfirmInput request)
        {
            if (request.rowVersion == null || request.rowVersion.Length != 8)
                return BadRequest(new { message = "Send the rowVersion from the claim." });

            var payment = await _db.Payments.FirstOrDefaultAsync(row => row.paymentId == id);
            if (payment == null)
                return NotFound(new { message = "That payment does not exist." });
            if (payment.paymentStatus != "Pending")
                return BadRequest(new { message = "Only a pending payment can be confirmed." });

            var claim = await _db.Claims.FirstOrDefaultAsync(row => row.claimId == payment.claimId);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });
            if (!CanTakePayment(claim.status))
                return BadRequest(new { message = "This claim cannot take a confirmed payment." });
            if (claim.payableAmount is null)
                return BadRequest(new { message = "This claim has no payable amount." });

            // Confirmed total before this payment
            var confirmedBefore = await _db.Payments
                .Where(row => row.claimId == claim.claimId && row.paymentStatus == "Confirmed")
                .SumAsync(row => row.paymentAmount);
            var confirmedTotal = confirmedBefore + payment.paymentAmount;
            var payable = claim.payableAmount.Value;
            var next = confirmedTotal >= payable ? "Paid" : "Partially Paid";
            var previous = claim.status;

            await using var transaction = await _db.Database.BeginTransactionAsync();
            _db.Entry(claim).Property(row => row.rowVersion).OriginalValue = request.rowVersion;

            payment.paymentStatus = "Confirmed";
            payment.confirmedBy = CurrentUserId();
            payment.confirmedAt = DateTime.Now;
            if (!string.IsNullOrWhiteSpace(request.transactionReference))
                payment.TransactionReference = request.transactionReference.Trim();

            if (next != previous)
            {
                claim.status = next;
                await AddTrail(
                    claim,
                    previous,
                    next,
                    "Payment of " + payment.paymentAmount.ToString("N2") + " confirmed.",
                    claim.claimNumber + " moved from " + previous + " to " + next + ".");
            }
            else
            {
                // Status is unchanged, so force an update. Then the rowVersion is checked.
                _db.Entry(claim).Property(row => row.status).IsModified = true;
            }

            try
            {
                await _db.SaveChangesAsync();
                await transaction.CommitAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                return Conflict(new { message = "Someone else saved this claim. Reload it and try again." });
            }

            await _db.Entry(claim).ReloadAsync();
            return Ok(new
            {
                payment = ToItem(payment),
                claim.claimId,
                claim.claimNumber,
                claim.status,
                payableAmount = claim.payableAmount,
                confirmedTotal,
                remaining = payable - confirmedTotal,
                claim.rowVersion
            });
        }

        private static bool CanTakePayment(string status)
        {
            return status == "Approved" || status == "Partially Paid";
        }

        private async Task<(decimal pending, decimal confirmed)> Totals(int claimId)
        {
            var rows = await _db.Payments.AsNoTracking()
                .Where(row => row.claimId == claimId)
                .Select(row => new { row.paymentStatus, row.paymentAmount })
                .ToListAsync();
            var pending = rows.Where(row => row.paymentStatus == "Pending").Sum(row => row.paymentAmount);
            var confirmed = rows.Where(row => row.paymentStatus == "Confirmed").Sum(row => row.paymentAmount);
            return (pending, confirmed);
        }

        private static object ToItem(Payments row)
        {
            return new
            {
                row.paymentId,
                row.claimId,
                row.paymentDate,
                amount = row.paymentAmount,
                row.paymentMethod,
                row.paymentStatus,
                row.payeeName,
                row.phone,
                row.TransactionReference,
                row.recordedBy,
                row.confirmedBy,
                row.confirmedAt
            };
        }

        
        private async Task AddTrail(Claims claim, string oldStatus, string newStatus, string remarks, string message)
        {
            _db.ClaimHistory.Add(new ClaimHistory
            {
                claimId = claim.claimId,
                oldStatus = oldStatus,
                NewStatus = newStatus,
                changedBy = CurrentUserId(),
                changeDate = DateTime.Now,
                remarks = remarks
            });

            var recipients = await _db.Users
                .Where(user => user.isActive && user.role != null && user.role.roleName == "Claims Manager")
                .Select(user => user.userId)
                .ToListAsync();

            if (claim.adjusterId is int adjusterId)
            {
                var adjusterUsers = await _db.Database.SqlQueryRaw<int>(
                    "SELECT userId AS Value FROM Adjusters WHERE adjusterId = {0} AND isActive = 1",
                    adjusterId).ToListAsync();
                if (adjusterUsers.Count == 1 && !recipients.Contains(adjusterUsers[0]))
                    recipients.Add(adjusterUsers[0]);
            }

            if (message.Length > 500)
                message = message[..500];

            foreach (var userId in recipients)
            {
                _db.Notices.Add(new Notices
                {
                    userId = userId,
                    claimId = claim.claimId,
                    message = message,
                    isRead = false,
                    createdAt = DateTime.Now
                });
            }
        }
        //  claims that can still take a payment, with their balances.
        [HttpGet("eligible")]
        [Authorize(Roles = ReadRoles)]
        public async Task<IActionResult> Eligible()
        {
            var claims = await _db.Claims.AsNoTracking()
                .Where(c => c.status == "Approved" || c.status == "Partially Paid")
                .OrderBy(c => c.claimNumber)
                .ToListAsync();

            var ids = claims.Select(c => c.claimId).ToList();
            var payments = await _db.Payments.AsNoTracking()
                .Where(p => ids.Contains(p.claimId))
                .ToListAsync();

            var result = claims.Select(c => Balance(c, payments.Where(p => p.claimId == c.claimId))).ToList();
            return Ok(result);
        }

        //  find a claim by claim number, or a payment by transaction reference.
        [HttpGet("search")]
        [Authorize(Roles = ReadRoles)]
        public async Task<IActionResult> Search([FromQuery] string? q)
        {
            var term = q?.Trim() ?? "";
            if (term.Length == 0)
                return BadRequest(new { message = "Enter a claim number or a transaction reference." });
            if (term.Length > 100)
                return BadRequest(new { message = "The search text cannot be longer than 100 characters." });

            var claims = await _db.Claims.AsNoTracking()
                .Where(c => c.claimNumber.Contains(term)
                    || _db.Payments.Any(p => p.claimId == c.claimId
                        && p.TransactionReference != null
                        && p.TransactionReference.Contains(term)))
                .OrderBy(c => c.claimNumber)
                .Take(50)
                .ToListAsync();

            var ids = claims.Select(c => c.claimId).ToList();
            var payments = await _db.Payments.AsNoTracking()
                .Where(p => ids.Contains(p.claimId))
                .OrderBy(p => p.paymentDate)
                .ToListAsync();

            var results = claims.Select(c =>
            {
                var mine = payments.Where(p => p.claimId == c.claimId).ToList();
                var (pending, confirmed) = Sums(mine);
                var payable = c.payableAmount ?? 0m;
                return new
                {
                    c.claimId,
                    c.claimNumber,
                    c.status,
                    payableAmount = c.payableAmount,
                    pendingTotal = pending,
                    confirmedTotal = confirmed,
                    remaining = payable - pending - confirmed,
                    payments = mine.Select(ToItem).ToList()
                };
            }).ToList();

            return Ok(results);   // an empty list means nothing matched
        }

        //  one Confirmed payment, for a receipt. A Pending payment is not returned.
        [HttpGet("{id:int}/receipt")]
        [Authorize(Roles = ReadRoles)]
        public async Task<IActionResult> Receipt(int id)
        {
            var payment = await _db.Payments.AsNoTracking()
                .FirstOrDefaultAsync(p => p.paymentId == id && p.paymentStatus == "Confirmed");
            if (payment == null)
                return NotFound(new { message = "There is no confirmed payment with that number." });

            var claim = await _db.Claims.AsNoTracking().FirstAsync(c => c.claimId == payment.claimId);
            var names = await _db.Users.AsNoTracking()
                .Where(u => u.userId == payment.recordedBy || u.userId == payment.confirmedBy)
                .ToDictionaryAsync(u => u.userId, u => u.userName);

            return Ok(new
            {
                payment.paymentId,
                payment.claimId,
                claim.claimNumber,
                claimStatus = claim.status,
                payment.payeeName,
                payment.phone,
                payment.paymentMethod,
                amount = payment.paymentAmount,
                transactionReference = payment.TransactionReference,
                payment.paymentDate,
                payment.confirmedAt,
                payment.recordedBy,
                recordedByName = names.GetValueOrDefault(payment.recordedBy),
                payment.confirmedBy,
                confirmedByName = payment.confirmedBy.HasValue
                    ? names.GetValueOrDefault(payment.confirmedBy.Value)
                    : null
            });
        }

        private static (decimal pending, decimal confirmed) Sums(IEnumerable<Payments> rows)
        {
            var list = rows.ToList();
            return (
                list.Where(r => r.paymentStatus == "Pending").Sum(r => r.paymentAmount),
                list.Where(r => r.paymentStatus == "Confirmed").Sum(r => r.paymentAmount));
        }

        private static object Balance(Claims claim, IEnumerable<Payments> rows)
        {
            var (pending, confirmed) = Sums(rows);
            var payable = claim.payableAmount ?? 0m;
            return new
            {
                claim.claimId,
                claim.claimNumber,
                claim.status,
                payableAmount = claim.payableAmount,
                pendingTotal = pending,
                confirmedTotal = confirmed,
                remaining = payable - pending - confirmed
            };
        }

        private int CurrentUserId()
        {
            return int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        }
    }
}