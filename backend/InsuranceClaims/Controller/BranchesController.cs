using InsuranceClaims.Data;
using InsuranceClaims.Model;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace InsuranceClaims.Controller
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize] // any signed-in staff may view
    public class BranchesController : ControllerBase
    {
        private const string Admin = "Administrator";

        private readonly InsuranceDbContext _db;

        public BranchesController(InsuranceDbContext db)
        {
            _db = db;
        }

        public class BranchInput
        {
            public string branchNumber { get; set; } = "";
            public string branchName { get; set; } = "";
            public string? location { get; set; }
            public string? phone { get; set; }
            public string? email { get; set; }
            public bool? isActive { get; set; }
        }

        private static string? Validate(BranchInput d)
        {
            if (string.IsNullOrWhiteSpace(d.branchNumber))
                return "Branch number is required.";
            if (string.IsNullOrWhiteSpace(d.branchName))
                return "Branch name is required.";
            return null;
        }

        [HttpGet]
        public async Task<IActionResult> List([FromQuery] string? search)
        {
            var query = _db.Branches.AsNoTracking();

            if (!string.IsNullOrWhiteSpace(search))
            {
                var s = search.Trim();
                query = query.Where(b =>
                    b.branchNumber.Contains(s) ||
                    b.branchName.Contains(s) ||
                    b.location.Contains(s));
            }

            return Ok(await query.OrderBy(b => b.branchName).ToListAsync());
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> Get(int id)
        {
            var branch = await _db.Branches.AsNoTracking()
                .FirstOrDefaultAsync(b => b.branchId == id);
            if (branch == null) return NotFound("Branch not found.");
            return Ok(branch);
        }

        [HttpPost]
        [Authorize(Roles = Admin)]
        public async Task<IActionResult> Create(BranchInput d)
        {
            var error = Validate(d);
            if (error != null) return BadRequest(error);

            var number = d.branchNumber.Trim();
            if (await _db.Branches.AnyAsync(b => b.branchNumber == number))
                return Conflict("That branch number already exists.");

            var branch = new Branches
            {
                branchNumber = number,
                branchName = d.branchName.Trim(),
                location = d.location?.Trim() ?? "",
                phone = d.phone?.Trim() ?? "",
                email = d.email?.Trim() ?? "",
                isActive = d.isActive ?? true
            };

            _db.Branches.Add(branch);
            await _db.SaveChangesAsync();
            return CreatedAtAction(nameof(Get), new { id = branch.branchId }, branch);
        }

        [HttpPut("{id:int}")]
        [Authorize(Roles = Admin)]
        public async Task<IActionResult> Update(int id, BranchInput d)
        {
            var error = Validate(d);
            if (error != null) return BadRequest(error);

            var branch = await _db.Branches.FirstOrDefaultAsync(b => b.branchId == id);
            if (branch == null) return NotFound("Branch not found.");

            var number = d.branchNumber.Trim();
            if (await _db.Branches.AnyAsync(b => b.branchNumber == number && b.branchId != id))
                return Conflict("That branch number already exists.");

            branch.branchNumber = number;
            branch.branchName = d.branchName.Trim();
            branch.location = d.location?.Trim() ?? "";
            branch.phone = d.phone?.Trim() ?? "";
            branch.email = d.email?.Trim() ?? "";
            if (d.isActive.HasValue) branch.isActive = d.isActive.Value;

            await _db.SaveChangesAsync();
            return Ok(branch);
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = Admin)]
        public async Task<IActionResult> Delete(int id)
        {
            var branch = await _db.Branches.FirstOrDefaultAsync(b => b.branchId == id);
            if (branch == null) return NotFound("Branch not found.");

            if (await _db.Users.AnyAsync(u => u.branchId == id))
                return Conflict("This branch has employees and cannot be deleted.");
            if (await _db.Adjusters.AnyAsync(a => a.branchId == id))
                return Conflict("This branch has adjusters and cannot be deleted.");
            if (await _db.Claims.AnyAsync(c => c.branchId == id))
                return Conflict("This branch has claims and cannot be deleted.");

            _db.Branches.Remove(branch);
            await _db.SaveChangesAsync();
            return NoContent();
        }
    }
}