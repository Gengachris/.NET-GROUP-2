using InsuranceClaims.Data;
using InsuranceClaims.Model;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace InsuranceClaims.Controller
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = AllowedRoles)]
    public class PolicyHoldersController : ControllerBase
    {
        // Check these against Esther's role names, and change only here.
        private const string AllowedRoles = "Administrator,Claims Manager";

        private readonly InsuranceDbContext _db;

        public PolicyHoldersController(InsuranceDbContext db)
        {
            _db = db;
        }

        public class PolicyHolderInput
        {
            public string firstName { get; set; } = "";
            public string lastName { get; set; } = "";
            public string? email { get; set; }
            public string? phone { get; set; }
            public string policyNumber { get; set; } = "";
            public string? address { get; set; }
            public DateTime? policyStartDate { get; set; }
            public DateTime? policyEndDate { get; set; }
            public decimal? coverAmount { get; set; }
            public decimal? excessAmount { get; set; }
            public byte[]? rowVersion { get; set; }   // sent back on update
        }

        private static string? Validate(PolicyHolderInput d)
        {
            if (string.IsNullOrWhiteSpace(d.firstName) || string.IsNullOrWhiteSpace(d.lastName))
                return "First name and last name are required.";
            if (string.IsNullOrWhiteSpace(d.policyNumber))
                return "Policy number is required.";
            if (d.policyStartDate == null || d.policyEndDate == null)
                return "Policy start date and end date are required.";
            if (d.policyEndDate <= d.policyStartDate)
                return "End date must be after start date.";
            if (d.coverAmount == null || d.coverAmount <= 0)
                return "Cover must be greater than zero.";
            if (d.excessAmount == null || d.excessAmount <= 0 || d.excessAmount >= d.coverAmount)
                return "Excess must be greater than zero and below cover.";
            return null;
        }

        [HttpGet]
        public async Task<IActionResult> List([FromQuery] string? search)
        {
            var query = _db.PolicyHolders.AsNoTracking();

            if (!string.IsNullOrWhiteSpace(search))
            {
                var s = search.Trim();
                query = query.Where(p =>
                    p.policyNumber.Contains(s) ||
                    p.firstName.Contains(s) ||
                    p.lastName.Contains(s) ||
                    (p.phone != null && p.phone.Contains(s)));
            }

            return Ok(await query.OrderBy(p => p.policyNumber).ToListAsync());
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> Get(int id)
        {
            var holder = await _db.PolicyHolders.AsNoTracking()
                .FirstOrDefaultAsync(p => p.policyHolderId == id);
            if (holder == null) return NotFound("Policyholder not found.");
            return Ok(holder);
        }

        [HttpPost]
        public async Task<IActionResult> Create(PolicyHolderInput d)
        {
            var error = Validate(d);
            if (error != null) return BadRequest(error);

            var number = d.policyNumber.Trim();
            if (await _db.PolicyHolders.AnyAsync(p => p.policyNumber == number))
                return Conflict("That policy number already exists.");

            var holder = new PolicyHolders
            {
                firstName = d.firstName.Trim(),
                lastName = d.lastName.Trim(),
                email = d.email ?? "",
                phone = d.phone ?? "",
                policyNumber = number,
                address = d.address ?? "",
                createdAt = DateTime.Now,
                policyStartDate = d.policyStartDate,
                policyEndDate = d.policyEndDate,
                coverAmount = d.coverAmount,
                excessAmount = d.excessAmount
            };

            _db.PolicyHolders.Add(holder);
            await _db.SaveChangesAsync();
            return CreatedAtAction(nameof(Get), new { id = holder.policyHolderId }, holder);
        }

        [HttpPut("{id:int}")]
        public async Task<IActionResult> Update(int id, PolicyHolderInput d)
        {
            var error = Validate(d);
            if (error != null) return BadRequest(error);

            var holder = await _db.PolicyHolders.FirstOrDefaultAsync(p => p.policyHolderId == id);
            if (holder == null) return NotFound("Policyholder not found.");

            var number = d.policyNumber.Trim();
            if (await _db.PolicyHolders.AnyAsync(p => p.policyNumber == number && p.policyHolderId != id))
                return Conflict("That policy number already exists.");

            if (d.rowVersion != null)
                _db.Entry(holder).Property(p => p.rowVersion).OriginalValue = d.rowVersion;

            holder.firstName = d.firstName.Trim();
            holder.lastName = d.lastName.Trim();
            holder.email = d.email ?? "" ?? "";
            holder.phone = d.phone ?? "";
            holder.policyNumber = number;
            holder.address = d.address ?? "";
            holder.policyStartDate = d.policyStartDate;
            holder.policyEndDate = d.policyEndDate;
            holder.coverAmount = d.coverAmount;
            holder.excessAmount = d.excessAmount;

            try
            {
                await _db.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                return Conflict("This record was changed by someone else. Reload and try again.");
            }

            return Ok(holder);
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            var holder = await _db.PolicyHolders.FirstOrDefaultAsync(p => p.policyHolderId == id);
            if (holder == null) return NotFound("Policyholder not found.");

            if (await _db.Claims.AnyAsync(c => c.policyHolderId == id))
                return Conflict("This policyholder has claims and cannot be deleted.");

            _db.PolicyHolders.Remove(holder);
            await _db.SaveChangesAsync();
            return NoContent();
        }
    }
}