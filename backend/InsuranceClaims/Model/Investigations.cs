namespace InsuranceClaims.Model
{
    public class Investigations
    {
        public int investigationId { get; set; }
        public int claimId { get; set; }
        public int adjusterId { get; set; }
        public DateTime investigationDate { get; set; }
        public string findings { get; set; } = "";
        public decimal recommendedAmount { get; set; }
        public string remarks { get; set; } = "";
        public string investigationStatus { get; set; } = "";
        public decimal? reserveAmount { get; set; }

    }
}
