namespace InsuranceClaims.Model
{
    public class NoticeItem
    {
        public int noticeId { get; set; }
        public int claimId { get; set; }
        public string message { get; set; } = "";
        public bool isRead { get; set; }
        public DateTime createdAt { get; set; }
    }

    public class NoticeCount
    {
        public int unread { get; set; }
    }

}
