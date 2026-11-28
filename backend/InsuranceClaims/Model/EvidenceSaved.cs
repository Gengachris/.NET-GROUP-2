namespace InsuranceClaims.Model
{
    public class EvidenceSaved
    {

        public int fileId { get; set; }
        public int claimId { get; set; }
        public string originalName { get; set; } = "";
        public string contentType { get; set; } = "";
        public long sizeBytes { get; set; }
        public DateTime uploadedAt { get; set; }

    }
}
