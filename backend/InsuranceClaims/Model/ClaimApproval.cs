namespace InsuranceClaims.Model
{
    public class ClaimApproval
    {
        public decimal approvedAmount { get; set; }
        public byte[] rowVersion { get; set; } = Array.Empty<byte>();
    }

    public class ClaimApproved
    {
        public int claimId { get; set; }
        public string claimNumber { get; set; } = "";
        public string status { get; set; } = "";
        public decimal? approvedAmount { get; set; }
        public decimal? excessApplied { get; set; }
        public decimal? payableAmount { get; set; }
        public string? rejectionReason { get; set; }
        public byte[] rowVersion { get; set; } = Array.Empty<byte>();
    }
}
