namespace InsuranceClaims.Model
{
    public class ClaimHistory
    {

        public int historyId { get; set; }
        public int claimId { get; set; }
        public string oldStatus { get; set; } = "";
        public string NewStatus { get; set; } = "";
        public int changedBy { get; set; }
        public DateTime changeDate { get; set; }
        public string remarks { get; set; } = "";
    }
}
