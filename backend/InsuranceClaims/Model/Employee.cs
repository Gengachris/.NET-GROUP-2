namespace InsuranceClaims.Model
{
    public class EmployeeWrite
    {
        public string userName { get; set; } = "";
        public string email { get; set; } = "";
        public string? password { get; set; }
        public int roleId { get; set; }
        public int? branchId { get; set; }
        public decimal? approvalLimit { get; set; }
        public bool? isActive { get; set; }
    }
    public class EmployeeResponse
    {
        public int userId { get; set; }
        public string userName { get; set; } = "";
        public string email { get; set; } = "";
        public int roleId { get; set; }
        public string roleName { get; set; } = "";
        public bool isActive { get; set; }
        public int? branchId { get; set; }
        public decimal? approvalLimit { get; set; }
        public DateTime createdAt { get; set; }
    }
}
