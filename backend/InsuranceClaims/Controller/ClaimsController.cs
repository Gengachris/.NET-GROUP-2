using System.Security.Claims;
using InsuranceClaims.Data;
using InsuranceClaims.Model;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace InsuranceClaims.Controller
{
    [Route("api/[controller]")]
    [ApiController]
    public class ClaimsController : ControllerBase
    {
        private readonly InsuranceDbContext _db;
        private readonly IWebHostEnvironment _environment;

        public ClaimsController(InsuranceDbContext db, IWebHostEnvironment environment)
        {
            _db = db;
            _environment = environment;
        }

        [HttpGet]
        [Authorize(Roles = "Administrator,Claims Manager,Claims Adjuster")]
        public async Task<IActionResult> List(string? status, string? claimNumber, int? branchId)
        {
            var claims = _db.Claims.AsQueryable();

            if (User.IsInRole("Claims Adjuster")
                && !User.IsInRole("Administrator")
                && !User.IsInRole("Claims Manager"))
            {
                var adjusterIds = await _db.Adjusters
                    .Where(row => row.userId == CurrentUserId() && row.isActive)
                    .Select(row => row.adjusterId)
                    .ToListAsync();
                claims = claims.Where(row =>
                    row.adjusterId != null && adjusterIds.Contains(row.adjusterId.Value));
            }

            if (!string.IsNullOrWhiteSpace(status))
            {
                var stored = status.Trim();
                claims = claims.Where(row => row.status == stored);
            }

            if (!string.IsNullOrWhiteSpace(claimNumber))
            {
                var number = claimNumber.Trim();
                claims = claims.Where(row => row.claimNumber.Contains(number));
            }

            if (branchId is int branch && branch > 0)
                claims = claims.Where(row => row.branchId == branch);

            var rows = await claims
                .OrderByDescending(row => row.claimId)
                .Select(row => new
                {
                    row.claimId,
                    row.claimNumber,
                    row.status,
                    row.claimAmount,
                    row.incidentDate,
                    row.branchId,
                    row.adjusterId
                })
                .ToListAsync();

            return Ok(rows);
        }

        [HttpGet("{id:int}/notes")]
        [Authorize(Roles = "Administrator,Claims Manager,Claims Adjuster")]
        public async Task<IActionResult> Notes(int id)
        {
            var claim = await _db.Claims.FirstOrDefaultAsync(row => row.claimId == id);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });
            var blocked = await AdjusterMayTouch(claim);
            if (blocked != null)
                return blocked;

            var notes = await _db.ClaimNotes
                .Where(row => row.claimId == id)
                .OrderByDescending(row => row.createdAt)
                .Select(row => new
                {
                    row.noteId,
                    row.claimId,
                    row.userId,
                    row.note,
                    row.createdAt
                })
                .ToListAsync();

            return Ok(notes);
        }

        [HttpGet("{id:int}/history")]
        [Authorize(Roles = "Administrator,Claims Manager,Claims Adjuster")]
        public async Task<IActionResult> History(int id)
        {
            var claim = await _db.Claims.FirstOrDefaultAsync(row => row.claimId == id);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });
            var blocked = await AdjusterMayTouch(claim);
            if (blocked != null)
                return blocked;

            var history = await _db.ClaimHistory
                .Where(row => row.claimId == id)
                .OrderBy(row => row.changeDate)
                .ThenBy(row => row.historyId)
                .Select(row => new
                {
                    row.historyId,
                    row.claimId,
                    row.oldStatus,
                    row.NewStatus,
                    row.changedBy,
                    row.changeDate,
                    row.remarks
                })
                .ToListAsync();

            return Ok(history);
        }

        [HttpGet("{id:int}/evidence")]
        [Authorize(Roles = "Administrator,Claims Manager,Claims Adjuster")]
        public async Task<IActionResult> Evidence(int id)
        {
            var claim = await _db.Claims.FirstOrDefaultAsync(row => row.claimId == id);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });
            var blocked = await AdjusterMayTouch(claim);
            if (blocked != null)
                return blocked;

            var files = await _db.EvidenceFiles
                .Where(row => row.claimId == id)
                .OrderByDescending(row => row.uploadedAt)
                .Select(row => new
                {
                    row.fileId,
                    row.claimId,
                    row.originalName,
                    row.contentType,
                    row.sizeBytes,
                    row.uploadedAt
                })
                .ToListAsync();

            return Ok(files);
        }

        [HttpGet("{id:int}")]
        [Authorize(Roles = "Administrator,Claims Manager,Claims Adjuster")]
        public async Task<IActionResult> GetOne(int id)
        {
            var claim = await _db.Claims.FirstOrDefaultAsync(row => row.claimId == id);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });
            var blocked = await AdjusterMayTouch(claim);
            if (blocked != null)
                return blocked;
            return Ok(new
            {
                claim.claimId,
                claim.claimNumber,
                claim.status,
                claim.rejectionReason,
                claim.branchId,
                claim.adjusterId,
                claim.rowVersion
            });
        }

        [HttpGet("{id:int}/cover")]
        [Authorize(Roles = "Administrator,Claims Manager,Claims Adjuster")]
        public async Task<IActionResult> Cover(int id)
        {
            var claim = await _db.Claims.FirstOrDefaultAsync(row => row.claimId == id);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });
            var blocked = await AdjusterMayTouch(claim);
            if (blocked != null)
                return blocked;

            var cover = await LoadCover(claim);
            if (cover == null)
                return BadRequest(new { message = "This policy has no cover amount or dates." });
            return Ok(cover);
        }

        [HttpPost]
        [Authorize(Roles = "Administrator,Claims Manager")]
        public async Task<IActionResult> Register(ClaimRegister request)
        {
            var error = await Validate(request);
            if (error != null)
                return BadRequest(new { message = error });

            var incident = request.incidentDate.Date;
            var recent = await _db.Claims.AnyAsync(row =>
                row.policyHolderId == request.policyHolderId
                && row.incidentDate >= incident.AddDays(-7)
                && row.incidentDate < incident.AddDays(1));

            var claim = new Claims
            {
                claimNumber = await NextClaimNumber(),
                claimDate = DateTime.Now,
                incidentDate = incident,
                claimAmount = decimal.Round(request.claimAmount, 2, MidpointRounding.AwayFromZero),
                incidentDescription = request.incidentDescription.Trim(),
                incidentLocation = request.incidentLocation.Trim(),
                status = "Submitted",
                policyHolderId = request.policyHolderId,
                branchId = request.branchId,
                registeredBy = CurrentUserId()
            };

            await using var transaction = await _db.Database.BeginTransactionAsync();
            _db.Claims.Add(claim);
            try
            {
                await _db.SaveChangesAsync();
                await AddTrail(claim, "None", "Submitted", "Claim registered.", claim.claimNumber + " was submitted.");
                await _db.SaveChangesAsync();
                await transaction.CommitAsync();
            }
            catch (DbUpdateException)
            {
                return BadRequest(new { message = "The claim number was just taken. Send the form again." });
            }

            return Ok(new ClaimRegistered
            {
                claimId = claim.claimId,
                claimNumber = claim.claimNumber,
                status = claim.status,
                warning = recent
                    ? "This policyholder already reported an accident in the past seven days."
                    : null
            });
        }

        [HttpPut("{id:int}/status")]
        [Authorize(Roles = "Administrator,Claims Manager")]
        public async Task<IActionResult> ChangeStatus(int id, ClaimStatus request)
        {
            if (request.rowVersion == null || request.rowVersion.Length != 8)
                return BadRequest(new { message = "Send the rowVersion from the claim." });

            var claim = await _db.Claims.FirstOrDefaultAsync(row => row.claimId == id);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });

            var next = request.status.Trim();
            var error = await Allowed(claim, next, request);
            if (error != null)
                return BadRequest(new { message = error });

            var previous = claim.status;
            var remarks = RemarksFor(next, request.remarks, request.rejectionReason);

            await using var transaction = await _db.Database.BeginTransactionAsync();
            _db.Entry(claim).Property(row => row.rowVersion).OriginalValue = request.rowVersion;
            claim.status = next;
            if (next == "Rejected")
                claim.rejectionReason = request.rejectionReason!.Trim();

            await AddTrail(
                claim,
                previous,
                next,
                remarks,
                claim.claimNumber + " moved from " + previous + " to " + next + ".");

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
            return Ok(new ClaimStatusResult
            {
                claimId = claim.claimId,
                claimNumber = claim.claimNumber,
                status = claim.status,
                rowVersion = claim.rowVersion
            });
        }

        [HttpPost("{id:int}/notes")]
        [Authorize(Roles = "Administrator,Claims Manager,Claims Adjuster")]
        public async Task<IActionResult> AddNote(int id, ClaimNote request)
        {
            if (string.IsNullOrWhiteSpace(request.note))
                return BadRequest(new { message = "The note is required." });

            var claim = await _db.Claims.FirstOrDefaultAsync(row => row.claimId == id);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });
            var blocked = await AdjusterMayTouch(claim);
            if (blocked != null)
                return blocked;

            var row = new ClaimNotes
            {
                claimId = claim.claimId,
                userId = CurrentUserId(),
                note = request.note.Trim(),
                createdAt = DateTime.Now
            };
            _db.ClaimNotes.Add(row);
            await _db.SaveChangesAsync();

            return Ok(new ClaimNoteSaved
            {
                noteId = row.noteId,
                claimId = row.claimId,
                userId = row.userId,
                note = row.note,
                createdAt = row.createdAt
            });
        }

        [HttpPost("{id:int}/evidence")]
        [Authorize(Roles = "Administrator,Claims Manager,Claims Adjuster")]
        [RequestSizeLimit(10 * 1024 * 1024)]
        public async Task<IActionResult> Upload(int id, IFormFile file)
        {
            if (file == null || file.Length == 0)
                return BadRequest(new { message = "Choose a file." });
            if (file.Length > 10 * 1024 * 1024)
                return BadRequest(new { message = "The file must be 10 MB or smaller." });

            var originalName = Path.GetFileName(file.FileName);
            if (string.IsNullOrWhiteSpace(originalName) || originalName.Length > 260)
                return BadRequest(new { message = "The file name is too long." });

            var contentType = ContentTypeFor(originalName);
            if (contentType == null)
                return BadRequest(new { message = "The file must be a pdf, jpg, or png." });

            var claim = await _db.Claims.FirstOrDefaultAsync(row => row.claimId == id);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });
            var blocked = await AdjusterMayTouch(claim);
            if (blocked != null)
                return blocked;

            var extension = contentType == "application/pdf" ? ".pdf" : contentType == "image/png" ? ".png" : ".jpg";
            var storedName = Guid.NewGuid().ToString("N") + extension;
            var folder = Path.Combine(_environment.ContentRootPath, "Evidence");
            Directory.CreateDirectory(folder);
            var fullPath = Path.Combine(folder, storedName);

            await using (var stream = System.IO.File.Create(fullPath))
            {
                await file.CopyToAsync(stream);
            }

            var row = new EvidenceFiles
            {
                claimId = claim.claimId,
                originalName = originalName,
                storedName = storedName,
                contentType = contentType,
                sizeBytes = file.Length,
                uploadedBy = CurrentUserId(),
                uploadedAt = DateTime.Now
            };
            _db.EvidenceFiles.Add(row);
            try
            {
                await _db.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                System.IO.File.Delete(fullPath);
                return BadRequest(new { message = "The file could not be saved." });
            }

            return Ok(new EvidenceSaved
            {
                fileId = row.fileId,
                claimId = row.claimId,
                originalName = row.originalName,
                contentType = row.contentType,
                sizeBytes = row.sizeBytes,
                uploadedAt = row.uploadedAt
            });
        }

        [HttpPut("{id:int}/adjuster")]
        [Authorize(Roles = "Administrator,Claims Manager")]
        public async Task<IActionResult> Assign(int id, ClaimAssign request)
        {
            if (request.rowVersion == null || request.rowVersion.Length != 8)
                return BadRequest(new { message = "Send the rowVersion from the claim." });

            var claim = await _db.Claims.FirstOrDefaultAsync(row => row.claimId == id);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });
            if (claim.adjusterId != null)
                return BadRequest(new { message = "This claim already has an adjuster." });
            if (claim.status != "Under Review")
                return BadRequest(new { message = "Assign an adjuster while the claim is under review." });

            var adjusterBranch = await _db.Database.SqlQueryRaw<int>(
                "SELECT branchId AS Value FROM Adjusters WHERE adjusterId = {0} AND isActive = 1",
                request.adjusterId).ToListAsync();
            if (adjusterBranch.Count == 0)
                return BadRequest(new { message = "That adjuster does not exist or is turned off." });
            if (adjusterBranch[0] != claim.branchId)
                return BadRequest(new { message = "That adjuster belongs to another branch." });

            await using var transaction = await _db.Database.BeginTransactionAsync();
            _db.Entry(claim).Property(row => row.rowVersion).OriginalValue = request.rowVersion;
            claim.adjusterId = request.adjusterId;
            claim.status = "Under Investigation";

            await AddTrail(
                claim,
                "Under Review",
                "Under Investigation",
                "Adjuster assigned.",
                claim.claimNumber + " moved from Under Review to Under Investigation.");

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
            return Ok(new ClaimAssigned
            {
                claimId = claim.claimId,
                claimNumber = claim.claimNumber,
                adjusterId = claim.adjusterId ?? request.adjusterId,
                status = claim.status,
                rowVersion = claim.rowVersion
            });
        }

        [HttpPut("{id:int}/approve")]
        [Authorize(Roles = "Administrator,Claims Manager")]
        public async Task<IActionResult> Approve(int id, ClaimApproval request)
        {
            if (request.rowVersion == null || request.rowVersion.Length != 8)
                return BadRequest(new { message = "Send the rowVersion from the claim." });

            var claim = await _db.Claims.FirstOrDefaultAsync(row => row.claimId == id);
            if (claim == null)
                return NotFound(new { message = "That claim does not exist." });
            if (claim.status != "Pending Approval")
                return BadRequest(new { message = "This claim is not waiting for approval." });
            if (claim.registeredBy == CurrentUserId())
                return BadRequest(new { message = "The employee who opened this claim cannot approve it." });

            var approver = await _db.Users.FirstOrDefaultAsync(user => user.userId == CurrentUserId());
            if (approver?.approvalLimit is null)
                return BadRequest(new { message = "This account has no approval limit." });

            var excessRows = await _db.Database.SqlQueryRaw<decimal>(
                "SELECT excessAmount AS Value FROM PolicyHolders WHERE policyHolderId = {0} AND excessAmount IS NOT NULL",
                claim.policyHolderId).ToListAsync();
            if (excessRows.Count == 0)
                return BadRequest(new { message = "This policy has no excess." });

            var approved = decimal.Round(request.approvedAmount, 2, MidpointRounding.AwayFromZero);
            var excess = decimal.Round(excessRows[0], 2, MidpointRounding.AwayFromZero);
            if (approved <= excess)
                return await RejectForExcess(claim, request.rowVersion, approved, excess);
            if (approved > claim.claimAmount)
                return BadRequest(new { message = "The approved amount cannot be above the claim amount." });

            var payable = decimal.Round(approved - excess, 2, MidpointRounding.AwayFromZero);
            var cover = await LoadCover(claim);
            if (cover == null)
                return BadRequest(new { message = "This policy has no cover amount or dates." });
            if (payable > cover.coverLeft)
                return BadRequest(new { message = "The payable amount is above the cover still left." });
            if (payable > decimal.Round(approver.approvalLimit.Value, 2, MidpointRounding.AwayFromZero))
                return BadRequest(new { message = "The payable amount is above your approval limit." });

            await using var transaction = await _db.Database.BeginTransactionAsync();
            _db.Entry(claim).Property(row => row.rowVersion).OriginalValue = request.rowVersion;
            claim.approvedAmount = approved;
            claim.excessApplied = excess;
            claim.payableAmount = payable;
            claim.rejectionReason = null;
            claim.status = "Approved";
            await AddTrail(
                claim,
                "Pending Approval",
                "Approved",
                "Claim approved.",
                claim.claimNumber + " moved from Pending Approval to Approved.");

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
            return Ok(ToApproved(claim));
        }

        private async Task<IActionResult> RejectForExcess(Claims claim, byte[] rowVersion, decimal approved, decimal excess)
        {
            await using var transaction = await _db.Database.BeginTransactionAsync();
            _db.Entry(claim).Property(row => row.rowVersion).OriginalValue = rowVersion;
            claim.approvedAmount = approved;
            claim.excessApplied = excess;
            claim.payableAmount = null;
            claim.rejectionReason = "The loss is not above the excess.";
            claim.status = "Rejected";
            await AddTrail(
                claim,
                "Pending Approval",
                "Rejected",
                claim.rejectionReason,
                claim.claimNumber + " moved from Pending Approval to Rejected.");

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
            return Ok(ToApproved(claim));
        }

        private static ClaimApproved ToApproved(Claims claim)
        {
            return new ClaimApproved
            {
                claimId = claim.claimId,
                claimNumber = claim.claimNumber,
                status = claim.status,
                approvedAmount = claim.approvedAmount,
                excessApplied = claim.excessApplied,
                payableAmount = claim.payableAmount,
                rejectionReason = claim.rejectionReason,
                rowVersion = claim.rowVersion
            };
        }

        private async Task<CoverLeft?> LoadCover(Claims claim)
        {
            var ready = await _db.Database.SqlQueryRaw<int>(
                "SELECT policyHolderId AS Value FROM PolicyHolders " +
                "WHERE policyHolderId = {0} AND coverAmount IS NOT NULL " +
                "AND policyStartDate IS NOT NULL AND policyEndDate IS NOT NULL",
                claim.policyHolderId).CountAsync();
            if (ready == 0)
                return null;

            var coverRows = await _db.Database.SqlQueryRaw<decimal>(
                "SELECT coverAmount AS Value FROM PolicyHolders WHERE policyHolderId = {0}",
                claim.policyHolderId).ToListAsync();
            var coverAmount = decimal.Round(coverRows[0], 2, MidpointRounding.AwayFromZero);

            var usedRows = await _db.Database.SqlQueryRaw<decimal>(
                "SELECT ISNULL(SUM(payableAmount), 0) AS Value FROM Claims " +
                "WHERE policyHolderId = {0} AND claimId <> {1} " +
                "AND status IN (N'Approved', N'Partially Paid', N'Paid') " +
                "AND incidentDate >= (SELECT policyStartDate FROM PolicyHolders WHERE policyHolderId = {0}) " +
                "AND incidentDate < DATEADD(day, 1, (SELECT policyEndDate FROM PolicyHolders WHERE policyHolderId = {0}))",
                claim.policyHolderId,
                claim.claimId).ToListAsync();
            var coverUsed = decimal.Round(usedRows[0], 2, MidpointRounding.AwayFromZero);

            return new CoverLeft
            {
                policyHolderId = claim.policyHolderId,
                coverAmount = coverAmount,
                coverUsed = coverUsed,
                coverLeft = decimal.Round(coverAmount - coverUsed, 2, MidpointRounding.AwayFromZero)
            };
        }

        private async Task<IActionResult?> AdjusterMayTouch(Claims claim)
        {
            if (User.IsInRole("Administrator") || User.IsInRole("Claims Manager"))
                return null;
            if (claim.adjusterId is int adjusterId)
            {
                var users = await _db.Database.SqlQueryRaw<int>(
                    "SELECT userId AS Value FROM Adjusters WHERE adjusterId = {0} AND isActive = 1",
                    adjusterId).ToListAsync();
                if (users.Count == 1 && users[0] == CurrentUserId())
                    return null;
            }
            return NotFound(new { message = "That claim is not assigned to you." });
        }

        private async Task<string?> Validate(ClaimRegister request)
        {
            if (string.IsNullOrWhiteSpace(request.incidentDescription)
                || string.IsNullOrWhiteSpace(request.incidentLocation))
                return "Location and description are required.";
            if (request.incidentLocation.Trim().Length > 200)
                return "The location cannot be longer than 200 characters.";
            if (request.claimAmount <= 0)
                return "The amount must be greater than zero.";
            if (request.incidentDate.Date > DateTime.Today)
                return "The incident date cannot be after today.";

            var holder = await _db.Database.SqlQueryRaw<int>(
                "SELECT CASE " +
                "WHEN policyStartDate IS NULL OR policyEndDate IS NULL THEN 1 " +
                "WHEN {1} < policyStartDate OR {1} > policyEndDate THEN 2 " +
                "ELSE 0 END AS Value " +
                "FROM PolicyHolders WHERE policyHolderId = {0}",
                request.policyHolderId,
                request.incidentDate.Date).ToListAsync();
            if (holder.Count == 0)
                return "That policyholder does not exist.";
            if (holder[0] == 1)
                return "This policy has no start and end dates.";
            if (holder[0] == 2)
                return "The incident date is outside this policy.";

            var branchCount = await _db.Database
                .SqlQueryRaw<int>(
                    "SELECT branchId AS Value FROM Branches WHERE branchId = {0} AND isActive = 1",
                    request.branchId)
                .CountAsync();
            if (branchCount == 0)
                return "That branch does not exist or is turned off.";
            return null;
        }

        private async Task<string?> Allowed(Claims claim, string next, ClaimStatus request)
        {
            if (next is "Partially Paid" or "Paid")
                return "A payment sets this status.";
            if (next == "Under Investigation")
                return "Assign an adjuster to move the claim under investigation.";
            if (next == "Pending Approval")
                return "Submit the investigation to move the claim to pending approval.";
            if (next == "Approved")
                return "Approval sets this status.";
            if (next != "Under Review" && next != "Pending Documents" && next != "Rejected")
                return "Use the stored status name.";
            if (next == claim.status)
                return "The claim is already in that status.";

            var allowed = (claim.status, next) switch
            {
                ("Submitted", "Under Review") => true,
                ("Submitted", "Rejected") => true,
                ("Under Review", "Pending Documents") => true,
                ("Under Review", "Rejected") => true,
                ("Pending Documents", "Under Review") => true,
                _ => false
            };
            if (!allowed)
                return "That status change is not allowed.";

            if (next == "Rejected")
            {
                if (string.IsNullOrWhiteSpace(request.rejectionReason))
                    return "A rejected claim needs a reason.";
                if (claim.registeredBy == CurrentUserId())
                    return "The employee who opened this claim cannot reject it.";
            }

            if (claim.status == "Pending Documents" && next == "Under Review")
            {
                var files = await _db.Database
                    .SqlQueryRaw<int>(
                        "SELECT fileId AS Value FROM EvidenceFiles WHERE claimId = {0}",
                        claim.claimId)
                    .CountAsync();
                if (files == 0)
                    return "This claim needs a document before it can return to review.";
            }

            return null;
        }

        private static string RemarksFor(string status, string? remarks, string? rejectionReason)
        {
            if (!string.IsNullOrWhiteSpace(remarks))
                return remarks.Trim();
            if (status == "Rejected")
                return rejectionReason!.Trim();
            if (status == "Pending Documents")
                return "Waiting for documents.";
            return "Claim is under review.";
        }

        private static string? ContentTypeFor(string fileName)
        {
            return Path.GetExtension(fileName).ToLowerInvariant() switch
            {
                ".pdf" => "application/pdf",
                ".jpg" => "image/jpeg",
                ".jpeg" => "image/jpeg",
                ".png" => "image/png",
                _ => null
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

        private async Task<string> NextClaimNumber()
        {
            var prefix = "CLM-" + DateTime.Now.Year + "-";
            var numbers = await _db.Claims
                .Where(row => row.claimNumber.StartsWith(prefix))
                .Select(row => row.claimNumber)
                .ToListAsync();
            var highest = 0;
            foreach (var number in numbers)
            {
                var tail = number.Length >= 4 ? number[^4..] : number;
                if (int.TryParse(tail, out var value) && value > highest)
                    highest = value;
            }
            return prefix + (highest + 1).ToString("0000");
        }

        private int CurrentUserId()
        {
            return int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        }
    }
}