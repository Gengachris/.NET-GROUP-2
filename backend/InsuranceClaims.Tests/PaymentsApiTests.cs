using System.Net;
using System.Net.Http.Json;

namespace InsuranceClaims.Tests;

public class PaymentsApiTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _f;
    public PaymentsApiTests(ApiFactory f) => _f = f;

    private HttpClient Finance() => _f.ClientFor("Finance Officer");

    private static object Pay(decimal amount) => new
    {
        amount,
        payeeName = "Test Person",
        paymentMethod = "Mobile Money"
    };

    private async Task<int> Record(HttpClient client, int claimId, decimal amount)
    {
        var response = await client.PostAsJsonAsync("/api/payments/claim/" + claimId, Pay(amount));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await ApiFactory.Body(response)).GetProperty("paymentId").GetInt32();
    }

    private async Task<string> RowVersion(HttpClient client, int claimId)
    {
        var response = await client.GetAsync("/api/payments/claim/" + claimId);
        return (await ApiFactory.Body(response)).GetProperty("rowVersion").GetString()!;
    }

    private static object ConfirmBody(string rowVersion) => new
    {
        rowVersion,
        transactionReference = "TX-" + Guid.NewGuid().ToString("N")[..6]
    };

    [Fact]
    public async Task Payments_need_a_token()
    {
        var response = await _f.ClientFor(null).GetAsync("/api/payments/claim/1");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task An_adjuster_cannot_use_payments()
    {
        var (_, _, claimId) = await _f.SeedClaim();
        var response = await _f.ClientFor("Claims Adjuster")
            .PostAsJsonAsync("/api/payments/claim/" + claimId, Pay(1000m));
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task A_claims_manager_can_view_but_not_record()
    {
        var (_, _, claimId) = await _f.SeedClaim();
        var client = _f.ClientFor("Claims Manager");

        var view = await client.GetAsync("/api/payments/claim/" + claimId);
        var record = await client.PostAsJsonAsync("/api/payments/claim/" + claimId, Pay(1000m));

        Assert.Equal(HttpStatusCode.OK, view.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, record.StatusCode);
    }

    [Fact]
    public async Task A_payment_is_saved_as_pending()
    {
        var (_, _, claimId) = await _f.SeedClaim();

        var response = await Finance().PostAsJsonAsync("/api/payments/claim/" + claimId, Pay(100000m));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Pending", (await ApiFactory.Body(response)).GetProperty("paymentStatus").GetString());
    }

    [Fact]
    public async Task A_payment_above_the_payable_amount_is_refused()
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);

        var response = await Finance().PostAsJsonAsync("/api/payments/claim/" + claimId, Pay(160000.01m));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("payable amount", await ApiFactory.Message(response));
    }

    [Fact]
    public async Task Pending_payments_count_toward_the_limit()
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);
        var client = Finance();
        await Record(client, claimId, 100000m);

        var response = await client.PostAsJsonAsync("/api/payments/claim/" + claimId, Pay(70000m));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task A_zero_amount_is_refused()
    {
        var (_, _, claimId) = await _f.SeedClaim();
        var response = await Finance().PostAsJsonAsync("/api/payments/claim/" + claimId, Pay(0m));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task A_payee_name_is_required()
    {
        var (_, _, claimId) = await _f.SeedClaim();
        var response = await Finance().PostAsJsonAsync("/api/payments/claim/" + claimId,
            new { amount = 1000m, payeeName = "", paymentMethod = "Cash" });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Theory]
    [InlineData("Submitted")]
    [InlineData("Under Review")]
    [InlineData("Pending Approval")]
    public async Task A_claim_that_is_not_approved_cannot_be_paid(string status)
    {
        var (_, _, claimId) = await _f.SeedClaim(status: status, payable: null);

        var response = await Finance().PostAsJsonAsync("/api/payments/claim/" + claimId, Pay(1000m));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("approved or partially paid", await ApiFactory.Message(response));
    }

    [Fact]
    public async Task A_rejected_claim_cannot_be_paid()
    {
        var (_, _, claimId) = await _f.SeedClaim(status: "Rejected", payable: null);

        var response = await Finance().PostAsJsonAsync("/api/payments/claim/" + claimId, Pay(1000m));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task A_pending_payment_can_be_deleted()
    {
        var (_, _, claimId) = await _f.SeedClaim();
        var client = Finance();
        var paymentId = await Record(client, claimId, 100000m);

        var response = await client.DeleteAsync("/api/payments/" + paymentId);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    [Fact]
    public async Task A_confirmed_payment_cannot_be_deleted()
    {
        var (_, _, claimId) = await _f.SeedClaim();
        var client = Finance();
        var paymentId = await Record(client, claimId, 100000m);
        await client.PutAsJsonAsync("/api/payments/" + paymentId + "/confirm",
            ConfirmBody(await RowVersion(client, claimId)));

        var response = await client.DeleteAsync("/api/payments/" + paymentId);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Only a pending payment", await ApiFactory.Message(response));
    }

    [Fact]
    public async Task Confirming_needs_the_claim_rowversion()
    {
        var (_, _, claimId) = await _f.SeedClaim();
        var client = Finance();
        var paymentId = await Record(client, claimId, 100000m);

        var response = await client.PutAsJsonAsync("/api/payments/" + paymentId + "/confirm",
            new { transactionReference = "TX" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task A_part_payment_makes_the_claim_partially_paid_then_paid()
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);
        var client = Finance();
        var first = await Record(client, claimId, 100000m);
        var second = await Record(client, claimId, 60000m);

        var firstResponse = await client.PutAsJsonAsync("/api/payments/" + first + "/confirm",
            ConfirmBody(await RowVersion(client, claimId)));
        var firstBody = await ApiFactory.Body(firstResponse);

        Assert.Equal(HttpStatusCode.OK, firstResponse.StatusCode);
        Assert.Equal("Partially Paid", firstBody.GetProperty("status").GetString());
        Assert.Equal(100000m, firstBody.GetProperty("confirmedTotal").GetDecimal());

        var secondResponse = await client.PutAsJsonAsync("/api/payments/" + second + "/confirm",
            ConfirmBody(firstBody.GetProperty("rowVersion").GetString()!));
        var secondBody = await ApiFactory.Body(secondResponse);

        Assert.Equal(HttpStatusCode.OK, secondResponse.StatusCode);
        Assert.Equal("Paid", secondBody.GetProperty("status").GetString());
        Assert.Equal(160000m, secondBody.GetProperty("confirmedTotal").GetDecimal());
        Assert.Equal(0m, secondBody.GetProperty("remaining").GetDecimal());
    }

    [Fact]
    public async Task A_paid_claim_takes_no_further_payment()
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);
        var client = Finance();
        var only = await Record(client, claimId, 160000m);
        await client.PutAsJsonAsync("/api/payments/" + only + "/confirm",
            ConfirmBody(await RowVersion(client, claimId)));

        var response = await client.PostAsJsonAsync("/api/payments/claim/" + claimId, Pay(1m));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task A_third_payment_is_refused_when_two_use_the_whole_amount()
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);
        var client = Finance();
        await Record(client, claimId, 100000m);
        await Record(client, claimId, 60000m);

        var response = await client.PostAsJsonAsync("/api/payments/claim/" + claimId, Pay(1m));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task An_old_rowversion_is_refused()
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);
        var client = Finance();
        var first = await Record(client, claimId, 50000m);
        var second = await Record(client, claimId, 50000m);
        var oldVersion = await RowVersion(client, claimId);

        var ok = await client.PutAsJsonAsync("/api/payments/" + first + "/confirm", ConfirmBody(oldVersion));
        var stale = await client.PutAsJsonAsync("/api/payments/" + second + "/confirm", ConfirmBody(oldVersion));

        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        Assert.Contains("Reload", await ApiFactory.Message(stale));
    }

    [Fact]
    public async Task A_confirmed_payment_cannot_be_confirmed_again()
    {
        var (_, _, claimId) = await _f.SeedClaim();
        var client = Finance();
        var id = await Record(client, claimId, 100000m);
        var done = await client.PutAsJsonAsync("/api/payments/" + id + "/confirm",
            ConfirmBody(await RowVersion(client, claimId)));
        Assert.Equal(HttpStatusCode.OK, done.StatusCode);

        var again = await client.PutAsJsonAsync("/api/payments/" + id + "/confirm",
            ConfirmBody(await RowVersion(client, claimId)));

        Assert.Equal(HttpStatusCode.BadRequest, again.StatusCode);
    }

    [Fact]
    public async Task Confirming_writes_a_history_row()
    {
        var (_, _, claimId) = await _f.SeedClaim(payable: 160000m);
        var client = Finance();
        var id = await Record(client, claimId, 100000m);
        await client.PutAsJsonAsync("/api/payments/" + id + "/confirm",
            ConfirmBody(await RowVersion(client, claimId)));

        var rows = 0;
        await _f.Db(async db =>
        {
            rows = await Task.FromResult(db.ClaimHistory.Count(h =>
                h.claimId == claimId && h.oldStatus == "Approved" && h.NewStatus == "Partially Paid"));
        });

        Assert.Equal(1, rows);
    }
}