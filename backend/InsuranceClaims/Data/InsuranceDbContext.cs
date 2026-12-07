using InsuranceClaims.Model;
using Microsoft.EntityFrameworkCore;

namespace InsuranceClaims.Data
{
    public class InsuranceDbContext : DbContext
    {
        public DbSet<Users> Users { get; set; }
        public DbSet<Roles> Roles { get; set; }
        public DbSet<Claims> Claims { get; set; }
        public DbSet<ClaimHistory> ClaimHistory { get; set; }
        public DbSet<Notices> Notices { get; set; }
        public DbSet<ClaimNotes> ClaimNotes { get; set; }
        public DbSet<EvidenceFiles> EvidenceFiles { get; set; }
        public DbSet<Investigations> Investigations { get; set; }
        public DbSet<PolicyHolders> PolicyHolders { get; set; }
        public DbSet<Branches> Branches { get; set; }
        public DbSet<Adjusters> Adjusters { get; set; }
        public DbSet<Payments> Payments { get; set; }
        public InsuranceDbContext(DbContextOptions<InsuranceDbContext> options) : base(options)
        {
        }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Roles>().HasKey(role => role.roleId);
            modelBuilder.Entity<Users>().HasKey(user => user.userId);

            modelBuilder.Entity<Claims>(claim =>
            {
                claim.HasKey(row => row.claimId);
                claim.Property(row => row.claimId).ValueGeneratedOnAdd();
                claim.Property(row => row.claimDate).HasColumnType("datetime");
                claim.Property(row => row.incidentDate).HasColumnType("datetime");
                claim.Property(row => row.claimAmount).HasColumnType("decimal(18,2)");
                claim.Property(row => row.approvedAmount).HasColumnType("decimal(18,2)");
                claim.Property(row => row.excessApplied).HasColumnType("decimal(18,2)");
                claim.Property(row => row.payableAmount).HasColumnType("decimal(18,2)");
                claim.Property(row => row.rowVersion).IsRowVersion();
            });

            modelBuilder.Entity<ClaimHistory>(history =>
            {
                history.HasKey(row => row.historyId);
                history.Property(row => row.historyId).ValueGeneratedOnAdd();
                history.Property(row => row.oldStatus).HasMaxLength(50);
                history.Property(row => row.NewStatus).HasMaxLength(50);
                history.Property(row => row.changeDate).HasColumnType("datetime");
            });

            modelBuilder.Entity<Notices>(notice =>
            {
                notice.HasKey(row => row.noticeId);
                notice.Property(row => row.noticeId).ValueGeneratedOnAdd();
                notice.Property(row => row.message).HasMaxLength(500);
                notice.Property(row => row.createdAt).HasColumnType("datetime");
            });

            modelBuilder.Entity<ClaimNotes>(note =>
            {
                note.HasKey(row => row.noteId);
                note.Property(row => row.noteId).ValueGeneratedOnAdd();
                note.Property(row => row.createdAt).HasColumnType("datetime");
            });

            modelBuilder.Entity<EvidenceFiles>(file =>
            {
                file.HasKey(row => row.fileId);
                file.Property(row => row.fileId).ValueGeneratedOnAdd();
                file.Property(row => row.originalName).HasMaxLength(260);
                file.Property(row => row.storedName).HasMaxLength(260);
                file.Property(row => row.contentType).HasMaxLength(100);
                file.Property(row => row.uploadedAt).HasColumnType("datetime");
            });

            modelBuilder.Entity<Investigations>(investigation =>
            {
                investigation.HasKey(row => row.investigationId);
                investigation.Property(row => row.investigationId).ValueGeneratedOnAdd();
                investigation.Property(row => row.investigationDate).HasColumnType("datetime");
                investigation.Property(row => row.recommendedAmount).HasColumnType("decimal(18,2)");
                investigation.Property(row => row.reserveAmount).HasColumnType("decimal(18,2)");
                investigation.Property(row => row.investigationStatus).HasMaxLength(50);
            });
            modelBuilder.Entity<PolicyHolders>(holder =>
            {
                holder.HasKey(row => row.policyHolderId);
                holder.Property(row => row.policyHolderId).ValueGeneratedOnAdd();
                holder.Property(row => row.createdAt).HasColumnType("datetime");
                holder.Property(row => row.policyStartDate).HasColumnType("date");
                holder.Property(row => row.policyEndDate).HasColumnType("date");
                holder.Property(row => row.coverAmount).HasColumnType("decimal(18,2)");
                holder.Property(row => row.excessAmount).HasColumnType("decimal(18,2)");
                holder.Property(row => row.rowVersion).IsRowVersion();
            });
            modelBuilder.Entity<Branches>(branch =>
            {
                branch.HasKey(row => row.branchId);
                branch.Property(row => row.branchId).ValueGeneratedOnAdd();
            });

            modelBuilder.Entity<Adjusters>(adjuster =>
            {
                adjuster.HasKey(row => row.adjusterId);
                adjuster.Property(row => row.adjusterId).ValueGeneratedOnAdd();
            });

            modelBuilder.Entity<Payments>(payment =>
            {
                payment.HasKey(row => row.paymentId);
                payment.Property(row => row.paymentId).ValueGeneratedOnAdd();
                payment.Property(row => row.paymentDate).HasColumnType("datetime");
                payment.Property(row => row.paymentAmount).HasColumnType("decimal(18,2)");
                payment.Property(row => row.paymentStatus).HasMaxLength(50);
                payment.Property(row => row.confirmedAt).HasColumnType("datetime");
                payment.Property(row => row.phone).HasMaxLength(50);
            });
        }
    }
}