namespace InsuranceClaims.Model
{
    public class ClaimAssign
    {
        public int adjusterId { get; set; }
        public byte[] rowVersion { get; set; } = Array.Empty<byte>();
    }

    public class ClaimAssigned
    {
        public int claimId { get; set; }
        public string claimNumber { get; set; } = "";
        public int adjusterId { get; set; }
        public string status { get; set; } = "";
        public byte[] rowVersion { get; set; } = Array.Empty<byte>();
    }
}
