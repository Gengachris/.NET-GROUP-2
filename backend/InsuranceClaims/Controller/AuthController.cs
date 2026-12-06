using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using InsuranceClaims.Data;
using InsuranceClaims.Model;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using OtpNet;

namespace InsuranceClaims.Controller
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly InsuranceDbContext _db;
        private readonly IConfiguration _configuration;

        public AuthController(InsuranceDbContext db, IConfiguration configuration)
        {
            _db = db;
            _configuration = configuration;
        }

        [HttpPost("login")]
        public async Task<IActionResult> Login(LoginRequest request)
        {
            var user = await FindUser(request);
            if (user == null)
                return Unauthorized(new { message = "Username or password is wrong, or the account is inactive." });

            if (user.role!.roleName != "Administrator")
                return Token(user);

            if (!user.authenticatorConfirmed)
                return Ok(await Setup(user));

            if (string.IsNullOrWhiteSpace(request.code))
                return Unauthorized(new { message = "Enter the code from your authenticator app.", codeRequired = true });

            if (!CodeMatches(user.authenticatorSecret!, request.code))
                return Unauthorized(new { message = "The authenticator code is wrong." });

            return Token(user);
        }

        [HttpPost("confirm")]
        public async Task<IActionResult> Confirm(LoginRequest request)
        {
            var user = await FindUser(request);
            if (user == null)
                return Unauthorized(new { message = "Username or password is wrong, or the account is inactive." });

            if (user.role!.roleName != "Administrator")
                return BadRequest(new { message = "This account does not use an authenticator." });

            if (string.IsNullOrWhiteSpace(user.authenticatorSecret))
                return BadRequest(new { message = "Sign in once to receive the authenticator setup." });

            if (!CodeMatches(user.authenticatorSecret, request.code))
                return Unauthorized(new { message = "The authenticator code is wrong." });

            user.authenticatorConfirmed = true;
            await _db.SaveChangesAsync();
            return Token(user);
        }

        private async Task<Users?> FindUser(LoginRequest request)
        {
            var login = request.userName.Trim();
            var user = await _db.Users
                .Include(row => row.role)
                .FirstOrDefaultAsync(row => row.userName == login || row.email == login);

            if (user == null || !user.isActive || user.role == null
                || !BCrypt.Net.BCrypt.Verify(request.password, user.passwordHash))
                return null;

            return user;
        }

        private async Task<LoginResponse> Setup(Users user)
        {
            if (string.IsNullOrWhiteSpace(user.authenticatorSecret))
            {
                user.authenticatorSecret = Base32Encoding.ToString(KeyGeneration.GenerateRandomKey(20));
                user.authenticatorConfirmed = false;
                await _db.SaveChangesAsync();
            }

            return new LoginResponse
            {
                userId = user.userId,
                userName = user.userName,
                role = user.role!.roleName,
                authenticatorSetup = true,
                secret = user.authenticatorSecret,
                otpauthUri = new OtpUri(OtpType.Totp, user.authenticatorSecret, user.userName, "InsuranceClaims").ToString()
            };
        }

        private static bool CodeMatches(string secret, string? code)
        {
            if (string.IsNullOrWhiteSpace(code))
                return false;

            var totp = new Totp(Base32Encoding.ToBytes(secret));
            return totp.VerifyTotp(code.Trim(), out _, new VerificationWindow(1, 1));
        }

        private IActionResult Token(Users user)
        {
            return Ok(new LoginResponse
            {
                token = CreateToken(user),
                userId = user.userId,
                userName = user.userName,
                role = user.role!.roleName
            });
        }

        private string CreateToken(Users user)
        {
            var key = _configuration["Jwt:Key"]
                ?? throw new InvalidOperationException("Jwt:Key is missing from appsettings.json.");
            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, user.userId.ToString()),
                new(ClaimTypes.Name, user.userName),
                new(ClaimTypes.Role, user.role!.roleName)
            };
            var credentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
                SecurityAlgorithms.HmacSha256);
            var token = new JwtSecurityToken(
                issuer: _configuration["Jwt:Issuer"],
                audience: _configuration["Jwt:Audience"],
                claims: claims,
                expires: DateTime.UtcNow.AddHours(8),
                signingCredentials: credentials);
            return new JwtSecurityTokenHandler().WriteToken(token);
        }
    }
}