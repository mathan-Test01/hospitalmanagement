namespace HMS.Domain.Entities;

public class StaffDutyRoster
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public string StaffRole { get; set; } = string.Empty; // Doctor, FloorNurse, Support
    public string? AssignedFloor { get; set; }
    public string ShiftType { get; set; } = "Day"; // Day (8AM-8PM), Night (8PM-8AM)
    public DateTime DutyDate { get; set; }
    public string Notes { get; set; } = string.Empty;
}

public class DutyAllocation
{
    public int Id { get; set; }
    public DateTime WeekStartDate { get; set; }
    public DateTime WeekEndDate { get; set; }
    public string StationType { get; set; } = string.Empty; // DoctorOP, FloorWard, Reception, Medical
    public string StationKey { get; set; } = string.Empty;
    public string StationLabel { get; set; } = string.Empty;
    public int SlotNumber { get; set; } = 1;
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public string ShiftType { get; set; } = "Day"; // Day, Night
    public bool IsRelief { get; set; }
    public string? ReplacedStaffName { get; set; }
    public DateTime? LeaveDate { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.Now;
}

public class AccountsLedger
{
    public int Id { get; set; }
    public DateTime TransactionDate { get; set; } = DateTime.UtcNow;
    public string Category { get; set; } = string.Empty; // OP Consultation, IP Discharge, Scan Center, Pharmacy, Ambulance
    public int? ReferenceId { get; set; }
    public string Description { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Type { get; set; } = "Income"; // Income
    public string RecordedBy { get; set; } = string.Empty;
}

public class Expense
{
    public int Id { get; set; }
    public DateTime ExpenseDate { get; set; } = DateTime.UtcNow;
    public string Category { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string VendorName { get; set; } = string.Empty;
    public string PaymentMode { get; set; } = "Cash"; // Cash, UPI, Bank Transfer
    public string RecordedBy { get; set; } = string.Empty;
}

public class AmbulanceTrip
{
    public int Id { get; set; }
    public DateTime TripDate { get; set; } = DateTime.Now;
    public string? PatientCode { get; set; }
    public string PatientName { get; set; } = string.Empty;
    public string PatientPhone { get; set; } = string.Empty;
    public string RouteDetails { get; set; } = string.Empty;
    public decimal AmountPaid { get; set; }
    public string PaymentMode { get; set; } = "Cash"; // Cash, UPI
    public string RecordedBy { get; set; } = string.Empty;
}

public class StaffSalary
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public decimal FixedMonthlySalary { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.Now;
}

public class SalaryPayment
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public string YearMonth { get; set; } = string.Empty; // e.g. 2026-12
    public decimal AmountPaid { get; set; }
    public DateTime PaymentDate { get; set; } = DateTime.Now;
    public string PaymentMode { get; set; } = "Bank Transfer";
    public string Status { get; set; } = "Paid";
    public string RecordedBy { get; set; } = string.Empty;
}

public class BillingInvoice
{
    public int Id { get; set; }
    public string BillNo { get; set; } = string.Empty;
    public int? PatientId { get; set; }
    public string PatientCode { get; set; } = string.Empty;
    public string PatientName { get; set; } = string.Empty;
    public string Category { get; set; } = "Medicine"; // Medicine | Lab | Discharge
    public int? ReferenceId { get; set; }
    public string ItemsSummary { get; set; } = string.Empty;
    public string ItemsJson { get; set; } = "[]";
    public decimal Amount { get; set; }
    public string PaymentStatus { get; set; } = "Pending"; // Pending | Paid | Cancelled
    public string? PaymentMode { get; set; } // Cash | UPI | Card | null
    public string FulfillmentStatus { get; set; } = "AwaitingPayment"; // AwaitingPayment | ReadyToFulfill | Completed
    public string CreatedBy { get; set; } = string.Empty;
    public string? PaidBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? PaidAt { get; set; }
    public DateTime? CompletedAt { get; set; }
}
