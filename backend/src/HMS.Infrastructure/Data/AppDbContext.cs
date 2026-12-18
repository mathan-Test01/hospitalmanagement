using Microsoft.EntityFrameworkCore;
using HMS.Domain.Entities;

namespace HMS.Infrastructure.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Role> Roles => Set<Role>();
    public DbSet<User> Users => Set<User>();
    public DbSet<Doctor> Doctors => Set<Doctor>();
    public DbSet<Nurse> Nurses => Set<Nurse>();
    public DbSet<Patient> Patients => Set<Patient>();
    public DbSet<OPAppointment> OPAppointments => Set<OPAppointment>();
    public DbSet<Room> Rooms => Set<Room>();
    public DbSet<IPAdmission> IPAdmissions => Set<IPAdmission>();
    public DbSet<PendingAdmission> PendingAdmissions => Set<PendingAdmission>();
    public DbSet<IPNursingLog> IPNursingLogs => Set<IPNursingLog>();
    public DbSet<Medicine> Medicines => Set<Medicine>();
    public DbSet<PharmacySale> PharmacySales => Set<PharmacySale>();
    public DbSet<PharmacySaleItem> PharmacySaleItems => Set<PharmacySaleItem>();
    public DbSet<IPMedicineRequest> IPMedicineRequests => Set<IPMedicineRequest>();
    public DbSet<StaffDutyRoster> StaffDutyRoster => Set<StaffDutyRoster>();
    public DbSet<DutyAllocation> DutyAllocations => Set<DutyAllocation>();
    public DbSet<AccountsLedger> AccountsLedger => Set<AccountsLedger>();
    public DbSet<Expense> Expenses => Set<Expense>();
    public DbSet<AmbulanceTrip> AmbulanceTrips => Set<AmbulanceTrip>();
    public DbSet<StaffSalary> StaffSalaries => Set<StaffSalary>();
    public DbSet<SalaryPayment> SalaryPayments => Set<SalaryPayment>();
    public DbSet<BillingInvoice> BillingInvoices => Set<BillingInvoice>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Role>().ToTable("Roles");
        modelBuilder.Entity<User>().ToTable("Users");
        modelBuilder.Entity<Doctor>().ToTable("Doctors");
        modelBuilder.Entity<Nurse>().ToTable("Nurses");
        modelBuilder.Entity<Patient>().ToTable("Patients");
        modelBuilder.Entity<OPAppointment>().ToTable("OPAppointments");
        modelBuilder.Entity<Room>().ToTable("Rooms");
        modelBuilder.Entity<IPAdmission>().ToTable("IPAdmissions");
        modelBuilder.Entity<PendingAdmission>().ToTable("PendingAdmissions");
        modelBuilder.Entity<IPNursingLog>().ToTable("IPNursingLogs");
        modelBuilder.Entity<Medicine>().ToTable("Medicines");
        modelBuilder.Entity<PharmacySale>().ToTable("PharmacySales");
        modelBuilder.Entity<PharmacySaleItem>().ToTable("PharmacySaleItems");
        modelBuilder.Entity<StaffDutyRoster>().ToTable("StaffDutyRoster");
        modelBuilder.Entity<DutyAllocation>().ToTable("DutyAllocations");
        modelBuilder.Entity<AccountsLedger>().ToTable("AccountsLedger");
        modelBuilder.Entity<Expense>().ToTable("Expenses");
        modelBuilder.Entity<AmbulanceTrip>().ToTable("AmbulanceTrips");
        modelBuilder.Entity<StaffSalary>().ToTable("StaffSalaries");
        modelBuilder.Entity<SalaryPayment>().ToTable("SalaryPayments");

        modelBuilder.Entity<User>()
            .HasIndex(u => u.Username)
            .IsUnique();

        modelBuilder.Entity<User>()
            .HasIndex(u => u.StaffCode)
            .IsUnique();

        modelBuilder.Entity<User>()
            .HasIndex(u => u.Email)
            .IsUnique();

        modelBuilder.Entity<Doctor>()
            .HasIndex(d => d.Code)
            .IsUnique();

        modelBuilder.Entity<Doctor>()
            .HasOne(d => d.User)
            .WithOne(u => u.DoctorProfile)
            .HasForeignKey<Doctor>(d => d.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<Nurse>()
            .HasOne(n => n.User)
            .WithOne(u => u.NurseProfile)
            .HasForeignKey<Nurse>(n => n.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<Room>()
            .HasIndex(r => r.RoomNumber)
            .IsUnique();

        modelBuilder.Entity<Patient>()
            .HasIndex(p => p.PatientCode)
            .IsUnique();

        modelBuilder.Entity<OPAppointment>()
            .HasOne(o => o.Patient)
            .WithMany()
            .HasForeignKey(o => o.PatientId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<OPAppointment>()
            .HasOne(o => o.Doctor)
            .WithMany()
            .HasForeignKey(o => o.DoctorId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<IPAdmission>()
            .HasOne(i => i.Patient)
            .WithMany()
            .HasForeignKey(i => i.PatientId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<IPAdmission>()
            .HasOne(i => i.Room)
            .WithMany()
            .HasForeignKey(i => i.RoomId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<IPAdmission>()
            .HasOne(i => i.Doctor)
            .WithMany()
            .HasForeignKey(i => i.DoctorId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<IPAdmission>()
            .HasOne(i => i.DayNurse)
            .WithMany()
            .HasForeignKey(i => i.DayNurseId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<IPAdmission>()
            .HasOne(i => i.NightNurse)
            .WithMany()
            .HasForeignKey(i => i.NightNurseId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<PharmacySale>()
            .HasOne(p => p.Patient)
            .WithMany()
            .HasForeignKey(p => p.PatientId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<PharmacySale>()
            .HasOne(p => p.Medicine)
            .WithMany()
            .HasForeignKey(p => p.MedicineId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<PharmacySaleItem>()
            .HasOne(i => i.PharmacySale)
            .WithMany(s => s.Items)
            .HasForeignKey(i => i.PharmacySaleId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<PharmacySaleItem>()
            .HasOne(i => i.Medicine)
            .WithMany()
            .HasForeignKey(i => i.MedicineId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<StaffDutyRoster>()
            .HasOne(r => r.User)
            .WithMany()
            .HasForeignKey(r => r.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
