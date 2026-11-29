namespace InsuranceClaims.Model
{
    public class Notices
    {
        public int noticeId { get; set; }
        public int userId { get; set; }
        public int claimId { get; set; }
        public string message { get; set; } = "";
        public bool isRead { get; set; }
        public DateTime createdAt { get; set; }
    }
}
