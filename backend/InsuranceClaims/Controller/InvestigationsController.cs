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

    [Authorize(Roles = "Claims Adjuster")]
    public class InvestigationsController : ControllerBase
    {
        private readonly InsuranceDbContext _db;
        public InvestigationsController(InsuranceDbContext db)
        {
            _db = db;
        }

        [HttpGet]
        public async Task<IActionResult> List()
        {
            var adjusterIds = await _db.Adjusters
                .Where(row => row.userId == CurrentUserId() && row.isActive)
                .Select(row => row.adjusterId)
                .ToListAsync();
            if (adjusterIds.Count == 0)
                return Ok(Array.Empty<object>());

            var claims = await _db.Claims
                .Where(row => row.adjusterId != null && adjusterIds.Contains(row.adjusterId.Value))
                .Where(row => row.status == "Under Investigation"
                    || _db.Investigations.Any(item =>
                        item.claimId == row.claimId && adjusterIds.Contains(item.adjusterId)))
                .OrderByDescending(row => row.claimId)
                .ToListAsync();

            var claimIds = claims.Select(row => row.claimId).ToList();
            var investigations = await _db.Investigations
                .Where(row => claimIds.Contains(row.claimId) && adjusterIds.Contains(row.adjusterId))
                .ToListAsync();

            var rows = claims.Select(claim =>
            {
                var latest = investigations
                    .Where(row => row.claimId == claim.claimId)
                    .OrderByDescending(row => row.investigationId)
                    .FirstOrDefault();
                return new
                {
                    claim.claimId,
                    claim.claimNumber,
                    claimStatus = claim.status,
                    claim.branchId,
                    investigationId = latest == null ? (int?)null : latest.investigationId,
                    investigationStatus = latest?.investigationStatus,
                    recommendedAmount = latest == null ? (decimal?)null : latest.recommendedAmount,
                    reserveAmount = latest?.reserveAmount
                };
            });

            return Ok(rows);
        }

        [HttpPost("{claimId:int}")]
        public async Task<IActionResult> Save(int claimId, InvestigationWrite request)
        {
            if (string.IsNullOrWhiteSpace(request.findings) || request.recommendedAmount <= 0)
                return BadRequest(new { message = "Findings are required and the recommended amount must be greater than zero." });
            var claim = await _db.Claims.FirstOrDefaultAsync(row => row.claimId == claimId);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });
            if (claim.status != "Under Investigation")
                return BadRequest(new { message = "This claim is not under investigation." });
            var adjusterId = await AssignedAdjusterId(claim);
            if (adjusterId == null)
                return BadRequest(new { message = "Only the assigned adjuster can add an investigation." });
            var submitted = await _db.Investigations.AnyAsync(row =>
                row.claimId == claimId && row.investigationStatus == "Submitted");
            if (submitted)
                return BadRequest(new { message = "This investigation is already submitted." });
            var open = await _db.Investigations.FirstOrDefaultAsync(row =>
                row.claimId == claimId && row.investigationStatus == "In Progress");
            if (open == null)
            {
                open = new Investigations
                {
                    claimId = claimId,
                    adjusterId = adjusterId.Value,
                    investigationDate = DateTime.Now,
                    investigationStatus = "In Progress"
                };
                _db.Investigations.Add(open);
            }
            open.findings = request.findings.Trim();
            open.recommendedAmount = decimal.Round(request.recommendedAmount, 2, MidpointRounding.AwayFromZero);
            open.remarks = request.remarks?.Trim() ?? "";
            await _db.SaveChangesAsync();
            return Ok(ToSaved(open, claim.status));
        }
        [HttpPut("{claimId:int}/submit")]
        public async Task<IActionResult> Submit(int claimId, InvestigationSubmit request)
        {
            if (request.rowVersion == null || request.rowVersion.Length != 8)
                return BadRequest(new { message = "Send the rowVersion from the claim." });
            if (request.reserveAmount <= 0)
                return BadRequest(new { message = "The reserve must be greater than zero." });
            var claim = await _db.Claims.FirstOrDefaultAsync(row => row.claimId == claimId);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });
            if (claim.status != "Under Investigation")
                return BadRequest(new { message = "This claim is not under investigation." });
            var adjusterId = await AssignedAdjusterId(claim);
            if (adjusterId == null)
                return BadRequest(new { message = "Only the assigned adjuster can add an investigation." });
            var open = await _db.Investigations.FirstOrDefaultAsync(row =>
                row.claimId == claimId
                && row.adjusterId == adjusterId
                && row.investigationStatus == "In Progress");
            if (open == null)
                return BadRequest(new { message = "Only your own in-progress investigation can be submitted." });
            await using var transaction = await _db.Database.BeginTransactionAsync();
            open.reserveAmount = decimal.Round(request.reserveAmount, 2, MidpointRounding.AwayFromZero);
            open.investigationStatus = "Submitted";
            _db.Entry(claim).Property(row => row.rowVersion).OriginalValue = request.rowVersion;
            claim.status = "Pending Approval";
            await AddTrail(claim, "Investigation submitted.", claim.claimNumber + " moved from Under Investigation to Pending Approval.");
            try
            {
                await _db.SaveChangesAsync();
                await transaction.CommitAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                return Conflict(new { message = "Someone else saved this claim. Reload it and try again." });
            }
            return Ok(ToSaved(open, claim.status));
        }
        private static InvestigationSaved ToSaved(Investigations row, string claimStatus)
        {
            return new InvestigationSaved
            {
                investigationId = row.investigationId,
                claimId = row.claimId,
                investigationStatus = row.investigationStatus,
                recommendedAmount = row.recommendedAmount,
                reserveAmount = row.reserveAmount,
                claimStatus = claimStatus
            };
        }
        private async Task<int?> AssignedAdjusterId(Claims claim)
        {
            if (claim.adjusterId is not int adjusterId)
                return null;
            var users = await _db.Database.SqlQueryRaw<int>(
                "SELECT userId AS Value FROM Adjusters WHERE adjusterId = {0} AND isActive = 1",
                adjusterId).ToListAsync();
            if (users.Count == 1 && users[0] == CurrentUserId())
                return adjusterId;
            return null;
        }
        private async Task AddTrail(Claims claim, string remarks, string message)
        {
            _db.ClaimHistory.Add(new ClaimHistory
            {
                claimId = claim.claimId,
                oldStatus = "Under Investigation",
                NewStatus = "Pending Approval",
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
        private int CurrentUserId()
        {
            return int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        }

    }
}