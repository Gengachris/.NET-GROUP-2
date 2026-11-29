namespace InsuranceClaims.Model
{
    public class EvidenceFiles
    {
        public int fileId { get; set; }
        public int claimId { get; set; }
        public string originalName { get; set; } = "";
        public string storedName { get; set; } = "";
        public string contentType { get; set; } = "";
        public long sizeBytes { get; set; }
        public int uploadedBy { get; set; }
        public DateTime uploadedAt { get; set; }

    }
}
