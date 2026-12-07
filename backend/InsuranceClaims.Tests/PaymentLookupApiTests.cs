using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace InsuranceClaims.Tests;

//  eligible claims, search, and receipt endpoints.
public class PaymentLookupApiTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _f;
    public PaymentLookupApiTests(ApiFactory f) => _f = f;

    private HttpClient Finance() => _f.ClientFor("Finance Officer");

    // ---------- helpers ----------

    private async Task<int> Record(HttpClient client, int claimId, decimal amount, string? phone = null)
    {
        var response = await client.PostAsJsonAsync("/api/payments/claim/" + claimId,
            new { amount, payeeName = "Test Person", paymentMethod = "Mobile Money", phone });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return Prop(await ApiFactory.Body(response), "paymentId").GetInt32();
    }

    private async Task Confirm(HttpClient client, int claimId, int paymentId, string reference)
    {
        var claim = await client.GetAsync("/api/payments/claim/" + claimId);
        var rowVersion = Prop(await ApiFactory.Body(claim), "rowVersion").GetString();

        var response = await client.PutAsJsonAsync("/api/payments/" + paymentId + "/confirm",
            new { rowVersion, transactionReference = reference });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    private async Task<string> ClaimNumber(int claimId)
    {
        var number = "";
        await _f.Db(async db => { number = (await db.Claims.FindAsync(claimId))!.claimNumber; });
        return number;
    }

    // Reads a JSON property whatever its letter case.
    private static JsonElement Prop(JsonElement element, string name)
    {
        foreach (var p in element.EnumerateObject())
            if (string.Equals(p.Name, name, StringComparison.OrdinalIgnoreCase))
                return p.Value;
        throw new KeyNotFoundException(name);
    }

    private static JsonElement? FindClaim(JsonElement list, int claimId)
    {
        foreach (var item in list.EnumerateArray())
            if (Prop(item, "claimId").GetInt32() == claimId)
                return item;
        return null;
    }

    // ---------- eligible claims ----------

    [Fact]
    public async Task Eligible_claims_need_a_token()
    {
        var response = await _f.ClientFor(null).GetAsync("/api/payments/eligible");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData("Claims Adjuster")]
    [InlineData("Branch Manager")]
    public async Task Eligible_claims_are_refused_for_roles_without_payment_access(string role)
    {
        var response = await _f.ClientFor(role).GetAsync("/api/payments/eligible");
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Theory]
    [InlineData("Administrator")]
    [InlineData("Claims Manager")]
    [InlineData("Finance Officer")]
    public async Task Eligible_claims_can_be_read_by_payment_roles(string role)
    {
        var response = await _f.ClientFor(role).GetAsync("/api/payments/eligible");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task An_approved_claim_with_no_payments_shows_the_full_balance()
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);

        var response = await Finance().GetAsync("/api/payments/eligible");
        var row = FindClaim(await ApiFactory.Body(response), claimId);

        Assert.NotNull(row);
        Assert.Equal("Approved", Prop(row!.Value, "status").GetString());
        Assert.Equal(await ClaimNumber(claimId), Prop(row.Value, "claimNumber").GetString());
        Assert.Equal(160000m, Prop(row.Value, "payableAmount").GetDecimal());
        Assert.Equal(0m, Prop(row.Value, "pendingTotal").GetDecimal());
        Assert.Equal(0m, Prop(row.Value, "confirmedTotal").GetDecimal());
        Assert.Equal(160000m, Prop(row.Value, "remaining").GetDecimal());
    }

    [Fact]
    public async Task Pending_and_confirmed_payments_both_count_against_the_balance()
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);
        var client = Finance();
        var first = await Record(client, claimId, 100000m);
        await Record(client, claimId, 30000m);
        await Confirm(client, claimId, first, ApiFactory.Unique("TXN"));

        var response = await client.GetAsync("/api/payments/eligible");
        var row = FindClaim(await ApiFactory.Body(response), claimId);

        Assert.NotNull(row);
        Assert.Equal("Partially Paid", Prop(row!.Value, "status").GetString());
        Assert.Equal(160000m, Prop(row.Value, "payableAmount").GetDecimal());
        Assert.Equal(30000m, Prop(row.Value, "pendingTotal").GetDecimal());
        Assert.Equal(100000m, Prop(row.Value, "confirmedTotal").GetDecimal());
        Assert.Equal(30000m, Prop(row.Value, "remaining").GetDecimal());
    }

    [Theory]
    [InlineData("Submitted")]
    [InlineData("Under Review")]
    [InlineData("Pending Approval")]
    [InlineData("Rejected")]
    [InlineData("Paid")]
    public async Task Other_statuses_are_not_listed_as_eligible(string status)
    {
        var (_, _, claimId) = await _f.SeedClaim(status: status, payable: status == "Paid" ? 160000m : null);

        var response = await Finance().GetAsync("/api/payments/eligible");

        Assert.Null(FindClaim(await ApiFactory.Body(response), claimId));
    }

    // ---------- search ----------

    [Fact]
    public async Task Search_needs_a_token()
    {
        var response = await _f.ClientFor(null).GetAsync("/api/payments/search?q=CLM");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Search_is_refused_for_an_adjuster()
    {
        var response = await _f.ClientFor("Claims Adjuster").GetAsync("/api/payments/search?q=CLM");
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Search_needs_some_text(string term)
    {
        var response = await Finance().GetAsync("/api/payments/search?q=" + Uri.EscapeDataString(term));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("claim number", await ApiFactory.Message(response));
    }

    [Fact]
    public async Task Search_without_a_term_is_refused()
    {
        var response = await Finance().GetAsync("/api/payments/search");
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Search_finds_a_claim_by_claim_number_with_its_payments()
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);
        var client = Finance();
        await Record(client, claimId, 100000m);
        var number = await ClaimNumber(claimId);

        var response = await client.GetAsync("/api/payments/search?q=" + Uri.EscapeDataString(number));
        var row = FindClaim(await ApiFactory.Body(response), claimId);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(row);
        Assert.Equal(number, Prop(row!.Value, "claimNumber").GetString());
        Assert.Equal(1, Prop(row.Value, "payments").GetArrayLength());
        Assert.Equal(60000m, Prop(row.Value, "remaining").GetDecimal());
    }

    [Fact]
    public async Task Search_finds_a_payment_by_transaction_reference()
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);
        var client = Finance();
        var paymentId = await Record(client, claimId, 100000m);
        var reference = ApiFactory.Unique("TXN");
        await Confirm(client, claimId, paymentId, reference);

        var response = await client.GetAsync("/api/payments/search?q=" + Uri.EscapeDataString(reference));
        var list = await ApiFactory.Body(response);
        var row = FindClaim(list, claimId);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(1, list.GetArrayLength());
        Assert.NotNull(row);
        var payment = Prop(row!.Value, "payments").EnumerateArray().Single();
        Assert.Equal(reference, Prop(payment, "transactionReference").GetString());
        Assert.Equal("Confirmed", Prop(payment, "paymentStatus").GetString());
    }

    [Fact]
    public async Task Search_with_no_match_returns_an_empty_list()
    {
        var response = await Finance().GetAsync("/api/payments/search?q=" + Uri.EscapeDataString("NO-SUCH-" + Guid.NewGuid().ToString("N")));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(0, (await ApiFactory.Body(response)).GetArrayLength());
    }

    // ---------- receipt ----------

    [Fact]
    public async Task Receipt_needs_a_token()
    {
        var response = await _f.ClientFor(null).GetAsync("/api/payments/1/receipt");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData("Claims Adjuster")]
    [InlineData("Branch Manager")]
    public async Task Receipt_is_refused_for_roles_without_payment_access(string role)
    {
        var response = await _f.ClientFor(role).GetAsync("/api/payments/1/receipt");
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Receipt_returns_a_confirmed_payment()
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);
        var client = Finance();
        var paymentId = await Record(client, claimId, 100000m, phone: "0788114417");
        var reference = ApiFactory.Unique("TXN");
        await Confirm(client, claimId, paymentId, reference);

        var response = await client.GetAsync("/api/payments/" + paymentId + "/receipt");
        var receipt = await ApiFactory.Body(response);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(paymentId, Prop(receipt, "paymentId").GetInt32());
        Assert.Equal(await ClaimNumber(claimId), Prop(receipt, "claimNumber").GetString());
        Assert.Equal("Test Person", Prop(receipt, "payeeName").GetString());
        Assert.Equal("0788114417", Prop(receipt, "phone").GetString());
        Assert.Equal("Mobile Money", Prop(receipt, "paymentMethod").GetString());
        Assert.Equal(100000m, Prop(receipt, "amount").GetDecimal());
        Assert.Equal(reference, Prop(receipt, "transactionReference").GetString());
        Assert.Equal(JsonValueKind.String, Prop(receipt, "confirmedAt").ValueKind);
        Assert.Equal("admin", Prop(receipt, "confirmedByName").GetString());
    }

    [Theory]
    [InlineData("Administrator")]
    [InlineData("Claims Manager")]
    [InlineData("Finance Officer")]
    public async Task Receipt_can_be_read_by_payment_roles(string role)
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);
        var finance = Finance();
        var paymentId = await Record(finance, claimId, 100000m);
        await Confirm(finance, claimId, paymentId, ApiFactory.Unique("TXN"));

        var response = await _f.ClientFor(role).GetAsync("/api/payments/" + paymentId + "/receipt");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Receipt_does_not_return_a_pending_payment()
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);
        var client = Finance();
        var paymentId = await Record(client, claimId, 100000m);

        var response = await client.GetAsync("/api/payments/" + paymentId + "/receipt");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Contains("confirmed payment", await ApiFactory.Message(response));
    }

    [Fact]
    public async Task Receipt_does_not_return_a_deleted_pending_payment()
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);
        var client = Finance();
        var paymentId = await Record(client, claimId, 100000m);
        await client.DeleteAsync("/api/payments/" + paymentId);

        var response = await client.GetAsync("/api/payments/" + paymentId + "/receipt");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Receipt_for_an_unknown_payment_is_not_found()
    {
        var response = await Finance().GetAsync("/api/payments/2000000000/receipt");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Contains("confirmed payment", await ApiFactory.Message(response));
    }
}