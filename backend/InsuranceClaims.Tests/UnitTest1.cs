using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using InsuranceClaims.Model;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace InsuranceClaims.Tests;

public class ClaimAccessTests : IClassFixture<ClaimApiFactory>
{
    private readonly ClaimApiFactory _factory;

    public ClaimAccessTests(ClaimApiFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Claim_requires_a_token()
    {
        var client = _factory.CreateClient();

        var response = await client.GetAsync("/api/Claims/3");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Adjuster_receives_a_token()
    {
        var client = _factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/Auth/login", new
        {
            userName = "adjuster1",
            password = "Adjuster@123"
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<LoginResponse>();
        Assert.False(string.IsNullOrWhiteSpace(body!.token));
    }

    [Fact]
    public async Task Administrator_must_enter_an_authenticator_code()
    {
        var client = _factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/Auth/login", new
        {
            userName = "admin",
            password = "Admin@123"
        });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Adjuster_can_read_claim_3()
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", await AdjusterToken());

        var response = await client.GetAsync("/api/Claims/3");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var claim = await response.Content.ReadFromJsonAsync<Claims>();
        Assert.Equal("CLM-2026-0003", claim!.claimNumber);
    }

    [Fact]
    public async Task Adjuster_can_read_the_cover_still_left()
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", await AdjusterToken());

        var response = await client.GetAsync("/api/Claims/3/cover");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Adjuster_cannot_approve_a_claim()
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", await AdjusterToken());

        var response = await client.PutAsJsonAsync("/api/Claims/3/approve", new
        {
            approvedAmount = 180000
        });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Adjuster_can_read_notices()
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", await AdjusterToken());

        var response = await client.GetAsync("/api/Notices");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Adjuster_can_read_the_unread_count()
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", await AdjusterToken());

        var response = await client.GetAsync("/api/Notices/unread");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<NoticeCount>();
        Assert.True(body!.unread >= 0);
    }

    [Fact]
    public async Task Approved_claim_cannot_take_an_investigation()
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", await AdjusterToken());

        var response = await client.PostAsJsonAsync("/api/Investigations/3", new
        {
            findings = "Checked the file.",
            recommendedAmount = 1000,
            remarks = ""
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(
            "This claim is not under investigation.",
            body.GetProperty("message").GetString());
    }

    private async Task<string> AdjusterToken()
    {
        var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/Auth/login", new
        {
            userName = "adjuster1",
            password = "Adjuster@123"
        });
        var body = await response.Content.ReadFromJsonAsync<LoginResponse>();
        return body!.token!;
    }
}

public class ClaimApiFactory : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddJsonFile("appsettings.Development.json", optional: false);
        });
    }
}