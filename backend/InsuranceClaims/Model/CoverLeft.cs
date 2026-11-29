namespace InsuranceClaims.Model
{
    public class CoverLeft
    {
        public int policyHolderId { get; set; }
        public decimal coverAmount { get; set; }
        public decimal coverUsed { get; set; }
        public decimal coverLeft { get; set; }

    }
}
