using System.Net;
using System.Net.Http.Json;

namespace InsuranceClaims.Tests;

public class RegisterApiTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _f;
    public RegisterApiTests(ApiFactory f) => _f = f;

    private static object Holder(string number, decimal cover = 500000m, decimal excess = 20000m,
        string start = "2026-01-01", string end = "2026-12-31") => new
        {
            firstName = "Test",
            lastName = "Person",
            email = "t@example.com",
            phone = "0788114417",
            policyNumber = number,
            address = "Kigali",
            policyStartDate = start,
            policyEndDate = end,
            coverAmount = cover,
            excessAmount = excess
        };

    private static object Branch(string number) => new
    {
        branchNumber = number,
        branchName = "Test Branch",
        location = "Kigali",
        phone = "0788000000",
        email = "b@example.com"
    };

    [Fact]
    public async Task Policyholder_without_a_token_is_unauthorized()
    {
        var response = await _f.ClientFor(null).GetAsync("/api/policyholders");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Policyholder_is_refused_for_an_adjuster()
    {
        var response = await _f.ClientFor("Claims Adjuster").GetAsync("/api/policyholders");
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Policyholder_can_be_created_by_a_claims_manager()
    {
        var response = await _f.ClientFor("Claims Manager")
            .PostAsJsonAsync("/api/policyholders", Holder(ApiFactory.Unique("POL")));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Fact]
    public async Task Policyholder_duplicate_policy_number_is_refused()
    {
        var client = _f.ClientFor("Administrator");
        var number = ApiFactory.Unique("POL");
        await client.PostAsJsonAsync("/api/policyholders", Holder(number));

        var second = await client.PostAsJsonAsync("/api/policyholders", Holder(number));

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Contains("already exists", await ApiFactory.Message(second));
    }

    [Fact]
    public async Task Policyholder_excess_must_be_below_cover()
    {
        var response = await _f.ClientFor("Administrator")
            .PostAsJsonAsync("/api/policyholders", Holder(ApiFactory.Unique("POL"), cover: 500000m, excess: 600000m));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Excess must be greater than zero and below cover", await ApiFactory.Message(response));
    }

    [Fact]
    public async Task Policyholder_excess_must_be_above_zero()
    {
        var response = await _f.ClientFor("Administrator")
            .PostAsJsonAsync("/api/policyholders", Holder(ApiFactory.Unique("POL"), excess: 0m));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Policyholder_cover_must_be_above_zero()
    {
        var response = await _f.ClientFor("Administrator")
            .PostAsJsonAsync("/api/policyholders", Holder(ApiFactory.Unique("POL"), cover: 0m, excess: 1m));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Cover must be greater than zero", await ApiFactory.Message(response));
    }

    [Fact]
    public async Task Policyholder_end_date_must_be_after_start_date()
    {
        var response = await _f.ClientFor("Administrator")
            .PostAsJsonAsync("/api/policyholders",
                Holder(ApiFactory.Unique("POL"), start: "2026-12-31", end: "2026-01-01"));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("End date must be after start date", await ApiFactory.Message(response));
    }

    [Fact]
    public async Task Policyholder_without_claims_can_be_deleted()
    {
        var client = _f.ClientFor("Administrator");
        var created = await client.PostAsJsonAsync("/api/policyholders", Holder(ApiFactory.Unique("POL")));
        var id = (await ApiFactory.Body(created)).GetProperty("policyHolderId").GetInt32();

        var response = await client.DeleteAsync("/api/policyholders/" + id);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    [Fact]
    public async Task Policyholder_with_a_claim_cannot_be_deleted()
    {
        var (holderId, _, _) = await _f.SeedClaim();

        var response = await _f.ClientFor("Administrator").DeleteAsync("/api/policyholders/" + holderId);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Contains("has claims", await ApiFactory.Message(response));
    }

    [Fact]
    public async Task Policyholder_can_be_created_without_email_phone_or_address()
    {
        var response = await _f.ClientFor("Administrator").PostAsJsonAsync("/api/policyholders", new
        {
            firstName = "Test",
            lastName = "Person",
            policyNumber = ApiFactory.Unique("POL"),
            policyStartDate = "2026-01-01",
            policyEndDate = "2026-12-31",
            coverAmount = 500000m,
            excessAmount = 20000m
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Fact]
    public async Task Branch_list_is_open_to_signed_in_staff()
    {
        var response = await _f.ClientFor("Claims Manager").GetAsync("/api/branches");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Branch_cannot_be_created_by_a_claims_manager()
    {
        var response = await _f.ClientFor("Claims Manager")
            .PostAsJsonAsync("/api/branches", Branch(ApiFactory.Unique("BR")));
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Branch_can_be_created_by_an_administrator_but_not_twice()
    {
        var client = _f.ClientFor("Administrator");
        var number = ApiFactory.Unique("BR");

        var first = await client.PostAsJsonAsync("/api/branches", Branch(number));
        var second = await client.PostAsJsonAsync("/api/branches", Branch(number));

        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }

    [Fact]
    public async Task Branch_with_a_claim_cannot_be_deleted()
    {
        var (_, branchId, _) = await _f.SeedClaim();

        var response = await _f.ClientFor("Administrator").DeleteAsync("/api/branches/" + branchId);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Contains("claims", await ApiFactory.Message(response));
    }

    [Fact]
    public async Task Branch_with_nothing_attached_can_be_deleted()
    {
        var client = _f.ClientFor("Administrator");
        var created = await client.PostAsJsonAsync("/api/branches", Branch(ApiFactory.Unique("BR")));
        var id = (await ApiFactory.Body(created)).GetProperty("branchId").GetInt32();

        var response = await client.DeleteAsync("/api/branches/" + id);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    private static object AdjusterBody(int userId, int branchId, string license) => new
    {
        userId,
        firstName = "Adj",
        lastName = "Test",
        licenseNumber = license,
        email = "a@example.com",
        phone = "0788000001",
        branchId
    };

    [Fact]
    public async Task Adjuster_must_be_linked_to_a_claims_adjuster_user()
    {
        var (_, branchId, _) = await _f.SeedClaim();

        var response = await _f.ClientFor("Administrator")
            .PostAsJsonAsync("/api/adjusters", AdjusterBody(1, branchId, ApiFactory.Unique("LIC")));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("not a Claims Adjuster", await ApiFactory.Message(response));
    }

    [Fact]
    public async Task Adjuster_licence_number_must_be_unique()
    {
        var (_, branchId, _) = await _f.SeedClaim();
        var client = _f.ClientFor("Administrator");
        var license = ApiFactory.Unique("LIC");

        var first = await client.PostAsJsonAsync("/api/adjusters",
            AdjusterBody(await _f.SeedAdjusterUser(), branchId, license));
        var second = await client.PostAsJsonAsync("/api/adjusters",
            AdjusterBody(await _f.SeedAdjusterUser(), branchId, license));

        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, second.StatusCode);
        Assert.Contains("licence number already exists", await ApiFactory.Message(second));
    }

    [Fact]
    public async Task Adjuster_with_a_claim_cannot_be_deleted()
    {
        var (_, branchId, claimId) = await _f.SeedClaim();
        var client = _f.ClientFor("Administrator");
        var created = await client.PostAsJsonAsync("/api/adjusters",
            AdjusterBody(await _f.SeedAdjusterUser(), branchId, ApiFactory.Unique("LIC")));
        var adjusterId = (await ApiFactory.Body(created)).GetProperty("adjusterId").GetInt32();

        await _f.Db(async db =>
        {
            var claim = await db.Claims.FindAsync(claimId);
            claim!.adjusterId = adjusterId;
            await db.SaveChangesAsync();
        });

        var response = await client.DeleteAsync("/api/adjusters/" + adjusterId);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Contains("isActive", await ApiFactory.Message(response));
    }
}