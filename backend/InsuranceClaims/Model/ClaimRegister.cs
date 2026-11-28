namespace InsuranceClaims.Model
{
    public class ClaimRegister
    {

        public int policyHolderId { get; set; }
        public int branchId { get; set; }
        public DateTime incidentDate { get; set; }
        public decimal claimAmount { get; set; }
        public string incidentDescription { get; set; } = "";
        public string incidentLocation { get; set; } = "";
    }

    public class ClaimRegistered
    {
        public int claimId { get; set; }
        public string claimNumber { get; set; } = "";
        public string status { get; set; } = "";
        public string? warning { get; set; }
    }

}
