namespace InsuranceClaims.Model
{
    public class PolicyHolders
    {
        public int policyHolderId { get; set; }
        public string firstName { get; set; } = "";
        public string lastName { get; set; } = "";
        public string? email { get; set; }
        public string? phone { get; set; }
        public string policyNumber { get; set; } = "";
        public string? address { get; set; }
        public DateTime createdAt { get; set; }

        public DateTime? policyStartDate { get; set; }
        public DateTime? policyEndDate { get; set; }
        public decimal? coverAmount { get; set; }
        public decimal? excessAmount { get; set; }

        public byte[] rowVersion { get; set; } = Array.Empty<byte>();
    }
}