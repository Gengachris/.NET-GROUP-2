namespace InsuranceClaims.Model
{
    public class Adjusters
    {
        public int adjusterId { get; set; }
        public int userId { get; set; }
        public string firstName { get; set; } = "";
        public string lastName { get; set; } = "";
        public string licenseNumber { get; set; } = "";
        public string email { get; set; } = "";
        public string phone { get; set; } = "";
        public int branchId { get; set; }
        public bool isActive { get; set; } = true;
    }
}