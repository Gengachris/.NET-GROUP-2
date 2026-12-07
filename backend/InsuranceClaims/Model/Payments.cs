namespace InsuranceClaims.Model
{
    public class Payments
    {
        public int paymentId { get; set; }
        public int claimId { get; set; }
        public DateTime paymentDate { get; set; }
        public decimal paymentAmount { get; set; }
        public string paymentMethod { get; set; } = "";
        public string paymentStatus { get; set; } = "Pending";   // Pending, Confirmed, Cancelled
        public string? TransactionReference { get; set; }
        public int recordedBy { get; set; }
        public string? payeeName { get; set; }
        public string? phone { get; set; }
        public int? confirmedBy { get; set; }
        public DateTime? confirmedAt { get; set; }
    }
}