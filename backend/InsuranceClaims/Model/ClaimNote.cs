namespace InsuranceClaims.Model
{
    public class ClaimNote
    {
        public string note { get; set; } = "";
    }
    public class ClaimNoteSaved
    {
        public int noteId { get; set; }
        public int claimId { get; set; }
        public int userId { get; set; }
        public string note { get; set; } = "";
        public DateTime createdAt { get; set; }
    }

}
