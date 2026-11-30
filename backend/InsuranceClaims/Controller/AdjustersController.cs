using InsuranceClaims.Data;
using InsuranceClaims.Model;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace InsuranceClaims.Controller
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = ReadRoles)]
    public class AdjustersController : ControllerBase
    {
        // Change role names here only.
        private const string ReadRoles = "Administrator,Claims Manager,Branch Manager";
        private const string WriteRoles = "Administrator";
        private const string AdjusterRole = "Claims Adjuster";

        private readonly InsuranceDbContext _db;

        public AdjustersController(InsuranceDbContext db)
        {
            _db = db;
        }

        public class AdjusterInput
        {
            public int userId { get; set; }
            public string firstName { get; set; } = "";
            public string lastName { get; set; } = "";
            public string licenseNumber { get; set; } = "";
            public string? email { get; set; }
            public string? phone { get; set; }
            public int branchId { get; set; }
            public bool? isActive { get; set; }
        }

        // Returns an error sentence, or null when the input is fine.
        private async Task<string?> Validate(AdjusterInput d, int? adjusterId)
        {
            if (string.IsNullOrWhiteSpace(d.firstName) || string.IsNullOrWhiteSpace(d.lastName))
                return "First name and last name are required.";
            if (string.IsNullOrWhiteSpace(d.licenseNumber))
                return "Licence number is required.";

            var user = await _db.Users.Include(u => u.role)
                .FirstOrDefaultAsync(u => u.userId == d.userId);
            if (user == null)
                return "That user does not exist.";
            if (!user.isActive)
                return "That user is not active.";
            if (user.role == null || user.role.roleName != AdjusterRole)
                return "That user is not a Claims Adjuster.";

            var branch = await _db.Branches.FirstOrDefaultAsync(b => b.branchId == d.branchId);
            if (branch == null)
                return "That branch does not exist.";
            if (!branch.isActive)
                return "That branch is not active.";

            var license = d.licenseNumber.Trim();
            if (await _db.Adjusters.AnyAsync(a => a.licenseNumber == license && a.adjusterId != adjusterId))
                return "That licence number already exists.";

            if (await _db.Adjusters.AnyAsync(a => a.userId == d.userId && a.adjusterId != adjusterId))
                return "That user is already linked to an adjuster.";

            return null;
        }

        [HttpGet]
        public async Task<IActionResult> List([FromQuery] string? search, [FromQuery] int? branchId)
        {
            var query = _db.Adjusters.AsNoTracking();

            if (branchId.HasValue)
                query = query.Where(a => a.branchId == branchId.Value);

            if (!string.IsNullOrWhiteSpace(search))
            {
                var s = search.Trim();
                query = query.Where(a =>
                    a.firstName.Contains(s) ||
                    a.lastName.Contains(s) ||
                    a.licenseNumber.Contains(s));
            }

            return Ok(await query.OrderBy(a => a.lastName).ThenBy(a => a.firstName).ToListAsync());
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> Get(int id)
        {
            var adjuster = await _db.Adjusters.AsNoTracking()
                .FirstOrDefaultAsync(a => a.adjusterId == id);
            if (adjuster == null) return NotFound("Adjuster not found.");
            return Ok(adjuster);
        }

        [HttpGet("{id:int}/claims")]
        public async Task<IActionResult> AssignedClaims(int id)
        {
            if (!await _db.Adjusters.AnyAsync(a => a.adjusterId == id))
                return NotFound("Adjuster not found.");

            var claims = await _db.Claims.AsNoTracking()
                .Where(c => c.adjusterId == id)
                .OrderByDescending(c => c.claimDate)
                .Select(c => new
                {
                    c.claimId,
                    c.claimNumber,
                    c.status,
                    c.claimAmount,
                    c.incidentDate,
                    c.branchId
                })
                .ToListAsync();

            return Ok(claims);
        }

        [HttpPost]
        [Authorize(Roles = WriteRoles)]
        public async Task<IActionResult> Create(AdjusterInput d)
        {
            var error = await Validate(d, null);
            if (error != null) return BadRequest(error);

            var adjuster = new Adjusters
            {
                userId = d.userId,
                firstName = d.firstName.Trim(),
                lastName = d.lastName.Trim(),
                licenseNumber = d.licenseNumber.Trim(),
                email = d.email?.Trim() ?? "",
                phone = d.phone?.Trim() ?? "",
                branchId = d.branchId,
                isActive = d.isActive ?? true
            };

            _db.Adjusters.Add(adjuster);
            await _db.SaveChangesAsync();
            return CreatedAtAction(nameof(Get), new { id = adjuster.adjusterId }, adjuster);
        }

        [HttpPut("{id:int}")]
        [Authorize(Roles = WriteRoles)]
        public async Task<IActionResult> Update(int id, AdjusterInput d)
        {
            var adjuster = await _db.Adjusters.FirstOrDefaultAsync(a => a.adjusterId == id);
            if (adjuster == null) return NotFound("Adjuster not found.");

            var error = await Validate(d, id);
            if (error != null) return BadRequest(error);

            adjuster.userId = d.userId;
            adjuster.firstName = d.firstName.Trim();
            adjuster.lastName = d.lastName.Trim();
            adjuster.licenseNumber = d.licenseNumber.Trim();
            adjuster.email = d.email?.Trim() ?? "";
            adjuster.phone = d.phone?.Trim() ?? "";
            adjuster.branchId = d.branchId;
            if (d.isActive.HasValue) adjuster.isActive = d.isActive.Value;

            await _db.SaveChangesAsync();
            return Ok(adjuster);
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = WriteRoles)]
        public async Task<IActionResult> Delete(int id)
        {
            var adjuster = await _db.Adjusters.FirstOrDefaultAsync(a => a.adjusterId == id);
            if (adjuster == null) return NotFound("Adjuster not found.");

            var hasWork =
                await _db.Claims.AnyAsync(c => c.adjusterId == id) ||
                await _db.Investigations.AnyAsync(i => i.adjusterId == id);

            if (hasWork)
                return Conflict("This adjuster has claims or investigations and cannot be deleted. Set isActive to false instead.");

            _db.Adjusters.Remove(adjuster);
            await _db.SaveChangesAsync();
            return NoContent();
        }
    }
}