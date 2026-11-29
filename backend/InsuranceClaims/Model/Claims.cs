namespace InsuranceClaims.Model
{
    public class Claims
    {

        public int claimId { get; set; }
        public string claimNumber { get; set; } = "";
        public DateTime claimDate { get; set; }
        public DateTime incidentDate { get; set; }
        public decimal claimAmount { get; set; }
        public decimal? approvedAmount { get; set; }
        public string incidentDescription { get; set; } = "";
        public string incidentLocation { get; set; } = "";
        public string status { get; set; } = "";
        public string? rejectionReason { get; set; }
        public int policyHolderId { get; set; }
        public int branchId { get; set; }
        public int? adjusterId { get; set; }
        public int? registeredBy { get; set; }
        public decimal? excessApplied { get; set; }
        public decimal? payableAmount { get; set; }
        public byte[] rowVersion { get; set; } = Array.Empty<byte>();

    }
}
