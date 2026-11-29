namespace InsuranceClaims.Model
{
    public class ClaimStatus
    {
        public string status { get; set; } = "";
        public string? rejectionReason { get; set; }
        public string? remarks { get; set; }
        public byte[] rowVersion { get; set; } = Array.Empty<byte>();

    }

    public class ClaimStatusResult
    {
        public int claimId { get; set; }
        public string claimNumber { get; set; } = "";
        public string status { get; set; } = "";
        public byte[] rowVersion { get; set; } = Array.Empty<byte>();
    }

}
