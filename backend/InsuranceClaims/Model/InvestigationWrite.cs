namespace InsuranceClaims.Model
{
    public class InvestigationWrite
    {
        public string findings { get; set; } = "";
        public decimal recommendedAmount { get; set; }
        public string remarks { get; set; } = "";
    }

    public class InvestigationSubmit
    {
        public decimal reserveAmount { get; set; }
        public byte[] rowVersion { get; set; } = Array.Empty<byte>();
    }
    public class InvestigationSaved
    {
        public int investigationId { get; set; }
        public int claimId { get; set; }
        public string investigationStatus { get; set; } = "";
        public decimal recommendedAmount { get; set; }
        public decimal? reserveAmount { get; set; }
        public string claimStatus { get; set; } = "";
    }
}
