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

    [Authorize(Roles = "Administrator")]
    public class EmployeesController : ControllerBase
    {
        private readonly InsuranceDbContext _db;
        public EmployeesController(InsuranceDbContext db)
        {
            _db = db;
        }
        [HttpGet]
        public async Task<IActionResult> List()
        {
            var rows = await _db.Users
                .Include(user => user.role)
                .OrderBy(user => user.userName)
                .ToListAsync();
            return Ok(rows.Select(ToResponse));
        }
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetOne(int id)
        {
            var user = await _db.Users.Include(row => row.role).FirstOrDefaultAsync(row => row.userId == id);
            if (user == null)
                return NotFound(new { message = "That employee does not exist." });
            return Ok(ToResponse(user));
        }
        [HttpPost]
        public async Task<IActionResult> Create(EmployeeWrite request)
        {
            var error = await Validate(request, requirePassword: true, currentId: 0);
            if (error != null)
                return BadRequest(new { message = error });
            var user = new Users
            {
                userName = request.userName.Trim(),
                email = request.email.Trim(),
                passwordHash = BCrypt.Net.BCrypt.HashPassword(request.password!),
                roleId = request.roleId,
                branchId = request.branchId,
                approvalLimit = RoundMoney(request.approvalLimit),
                isActive = request.isActive ?? true,
                createdAt = DateTime.Now
            };
            _db.Users.Add(user);
            if (!await Save())
                return BadRequest(new { message = "That username or email is already used." });
            await _db.Entry(user).Reference(row => row.role).LoadAsync();
            return Ok(ToResponse(user));
        }
        [HttpPut("{id:int}")]
        public async Task<IActionResult> Update(int id, EmployeeWrite request)
        {
            var user = await _db.Users.Include(row => row.role).FirstOrDefaultAsync(row => row.userId == id);
            if (user == null)
                return NotFound(new { message = "That employee does not exist." });
            var error = await Validate(request, requirePassword: false, currentId: id);
            if (error != null)
                return BadRequest(new { message = error });
            if (id == CurrentUserId())
            {
                if (request.isActive == false)
                    return BadRequest(new { message = "You cannot turn off the account you are signed in with." });
                var newRole = await _db.Roles.FindAsync(request.roleId);
                if (newRole == null || !string.Equals(newRole.roleName, "Administrator", StringComparison.OrdinalIgnoreCase))
                    return BadRequest(new { message = "You cannot remove your own Administrator role." });
            }
            user.userName = request.userName.Trim();
            user.email = request.email.Trim();
            user.roleId = request.roleId;
            user.branchId = request.branchId;
            user.approvalLimit = RoundMoney(request.approvalLimit);
            if (request.isActive.HasValue)
                user.isActive = request.isActive.Value;
            if (!string.IsNullOrWhiteSpace(request.password))
                user.passwordHash = BCrypt.Net.BCrypt.HashPassword(request.password);
            if (!await Save())
                return BadRequest(new { message = "That username or email is already used." });
            await _db.Entry(user).Reference(row => row.role).LoadAsync();
            return Ok(ToResponse(user));
        }
        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            if (id == CurrentUserId())
                return BadRequest(new { message = "You cannot delete the account you are signed in with." });
            var user = await _db.Users.FirstOrDefaultAsync(row => row.userId == id);
            if (user == null)
                return NotFound(new { message = "That employee does not exist." });
            _db.Users.Remove(user);
            try
            {
                await _db.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                return BadRequest(new { message = "This employee already has work. Turn the account off instead of deleting it." });
            }
            return NoContent();
        }
        private async Task<string?> Validate(EmployeeWrite request, bool requirePassword, int currentId)
        {
            if (string.IsNullOrWhiteSpace(request.userName) || string.IsNullOrWhiteSpace(request.email))
                return "Username and email are required.";
            if (requirePassword && (request.password == null || request.password.Length < 6))
                return "The password must be at least 6 characters.";
            if (!requirePassword && request.password != null && request.password.Length > 0 && request.password.Length < 6)
                return "The password must be at least 6 characters.";
            if (request.approvalLimit is < 0)
                return "The approval limit cannot be below zero.";
            if (!await _db.Roles.AnyAsync(role => role.roleId == request.roleId))
                return "That role does not exist.";
            if (request.branchId.HasValue)
            {
                var count = await _db.Database
                    .SqlQueryRaw<int>("SELECT branchId AS Value FROM Branches WHERE branchId = {0}", request.branchId.Value)
                    .CountAsync();
                if (count == 0)
                    return "That branch does not exist.";
            }
            var userName = request.userName.Trim();
            var email = request.email.Trim();
            var taken = await _db.Users.AnyAsync(user =>
                user.userId != currentId && (user.userName == userName || user.email == email));
            if (taken)
                return "That username or email is already used.";
            return null;
        }
        private async Task<bool> Save()
        {
            try
            {
                await _db.SaveChangesAsync();
                return true;
            }
            catch (DbUpdateException)
            {
                return false;
            }
        }
        private int CurrentUserId()
        {
            return int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        }
        private static decimal? RoundMoney(decimal? amount)
        {
            return amount is null ? null : decimal.Round(amount.Value, 2, MidpointRounding.AwayFromZero);
        }
        private static EmployeeResponse ToResponse(Users user)
        {
            return new EmployeeResponse
            {
                userId = user.userId,
                userName = user.userName,
                email = user.email,
                roleId = user.roleId,
                roleName = user.role?.roleName ?? "",
                isActive = user.isActive,
                branchId = user.branchId,
                approvalLimit = user.approvalLimit,
                createdAt = user.createdAt
            };
        }
    }

}
