namespace InsuranceClaims.Model
{
    public class Branches
    {
        public int branchId { get; set; }
        public string branchNumber { get; set; } = "";
        public string branchName { get; set; } = "";
        public string location { get; set; } = "";
        public string phone { get; set; } = "";
        public string email { get; set; } = "";
        public bool isActive { get; set; } = true;
    }
}