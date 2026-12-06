using System.IdentityModel.Tokens.Jwt;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using InsuranceClaims.Data;
using InsuranceClaims.Model;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;

namespace InsuranceClaims.Tests;

public class ApiFactory : WebApplicationFactory<Program>
{
    public const string JwtKey = "test-key-test-key-test-key-test-key-1234";
    public const string Issuer = "InsuranceClaimsTests";
    public const string Audience = "InsuranceClaimsTests";

    public ApiFactory()
    {
        var connection = Environment.GetEnvironmentVariable("INSURANCE_TEST_DB")
            ?? @"Server=.\SQLEXPRESS;Database=InsuranceClaims_Test;Trusted_Connection=True;TrustServerCertificate=True";

        if (!connection.Contains("_Test", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Tests must run against a database whose name ends with _Test.");

        Environment.SetEnvironmentVariable("ConnectionStrings__InsuranceClaims", connection);
        Environment.SetEnvironmentVariable("Jwt__Key", JwtKey);
        Environment.SetEnvironmentVariable("Jwt__Issuer", Issuer);
        Environment.SetEnvironmentVariable("Jwt__Audience", Audience);
    }

    public HttpClient ClientFor(string? role, int userId = 1)
    {
        var client = CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost")
        });
        if (role != null)
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(role, userId));
        return client;
    }

    public static string Token(string role, int userId)
    {
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
            new Claim(ClaimTypes.Name, "test"),
            new Claim(ClaimTypes.Role, role)
        };
        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(JwtKey)), SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(Issuer, Audience, claims,
            expires: DateTime.UtcNow.AddHours(1), signingCredentials: credentials);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public static string Unique(string prefix) => prefix + "-" + Guid.NewGuid().ToString("N")[..8];

    public static async Task<string> Message(HttpResponseMessage response)
    {
        var text = await response.Content.ReadAsStringAsync();
        try
        {
            using var doc = JsonDocument.Parse(text);
            if (doc.RootElement.ValueKind == JsonValueKind.Object
                && doc.RootElement.TryGetProperty("message", out var m))
                return m.GetString() ?? "";
        }
        catch (JsonException) { }
        return text.Trim('"');
    }

    public static async Task<JsonElement> Body(HttpResponseMessage response)
    {
        var text = await response.Content.ReadAsStringAsync();
        return JsonDocument.Parse(text).RootElement.Clone();
    }

    public async Task Db(Func<InsuranceDbContext, Task> work)
    {
        using var scope = Services.CreateScope();
        await work(scope.ServiceProvider.GetRequiredService<InsuranceDbContext>());
    }

    public async Task<(int holderId, int branchId, int claimId)> SeedClaim(
        string status = "Approved", decimal? payable = 160000m)
    {
        int holderId = 0, branchId = 0, claimId = 0;
        await Db(async db =>
        {
            var holder = new PolicyHolders
            {
                firstName = "Test",
                lastName = "Person",
                email = "t@example.com",
                phone = "0788114417",
                policyNumber = Unique("POL"),
                address = "Kigali",
                createdAt = DateTime.Now,
                policyStartDate = DateTime.Today.AddDays(-30),
                policyEndDate = DateTime.Today.AddDays(300),
                coverAmount = 500000m,
                excessAmount = 20000m
            };
            var branch = new Branches
            {
                branchNumber = Unique("BR"),
                branchName = "Test Branch",
                location = "Kigali",
                phone = "0788000000",
                email = "b@example.com",
                isActive = true
            };
            db.PolicyHolders.Add(holder);
            db.Branches.Add(branch);
            await db.SaveChangesAsync();

            var claim = new Claims
            {
                claimNumber = Unique("CLM"),
                claimDate = DateTime.Now,
                incidentDate = DateTime.Today.AddDays(-5),
                claimAmount = 200000m,
                incidentDescription = "Test",
                incidentLocation = "Kigali",
                status = status,
                policyHolderId = holder.policyHolderId,
                branchId = branch.branchId,
                approvedAmount = payable == null ? null : 180000m,
                excessApplied = payable == null ? null : 20000m,
                payableAmount = payable
            };
            db.Claims.Add(claim);
            await db.SaveChangesAsync();

            holderId = holder.policyHolderId;
            branchId = branch.branchId;
            claimId = claim.claimId;
        });
        return (holderId, branchId, claimId);
    }

    public async Task<int> SeedAdjusterUser()
    {
        var userId = 0;
        await Db(async db =>
        {
            var name = Unique("adj");
            var user = new Users
            {
                userName = name,
                email = name + "@example.com",
                passwordHash = "not-a-real-hash",
                roleId = 3,
                isActive = true,
                createdAt = DateTime.Now
            };
            db.Users.Add(user);
            await db.SaveChangesAsync();
            userId = user.userId;
        });
        return userId;
    }
}