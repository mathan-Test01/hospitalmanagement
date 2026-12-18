namespace HMS.Domain.Entities;

public class Patient
{
    public int Id { get; set; }
    public string PatientCode { get; set; } = string.Empty; // ST1001, ST1002...
    public string MrdNumber { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public int Age { get; set; }
    public string Gender { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string BloodGroup { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class OPAppointment
{
    public int Id { get; set; }
    public int PatientId { get; set; }
    public Patient Patient { get; set; } = null!;
    public int DoctorId { get; set; }
    public Doctor Doctor { get; set; } = null!;
    public string TokenNumber { get; set; } = string.Empty; // DOC1-001
    public int DailyTokenSeq { get; set; } = 1;
    public string BillNumber { get; set; } = string.Empty; // CON/ 53433
    public string PaymentMode { get; set; } = "Cash"; // Cash, UPI
    public string PatientStatus { get; set; } = "New"; // New, Old
    public DateTime AppointmentDate { get; set; } = DateTime.UtcNow;
    public string Symptoms { get; set; } = string.Empty;
    public string Diagnosis { get; set; } = string.Empty;
    public string PrescriptionNotes { get; set; } = string.Empty;
    public string Status { get; set; } = "Waiting"; // Waiting, In-Consultation, Completed
    public decimal ConsultationFee { get; set; } = 200m;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Room
{
    public int Id { get; set; }
    public string FloorNumber { get; set; } = string.Empty; // Ground Floor, 1st Floor, 2nd Floor, ICU
    public string RoomNumber { get; set; } = string.Empty;
    public string WardType { get; set; } = "General"; // General, Semi-Private, Private, ICU
    public string BedStatus { get; set; } = "Available"; // Available, Occupied, Maintenance
    public decimal DailyCharge { get; set; }
}

public class IPAdmission
{
    public int Id { get; set; }
    public int PatientId { get; set; }
    public Patient Patient { get; set; } = null!;
    public int RoomId { get; set; }
    public Room Room { get; set; } = null!;
    public int DoctorId { get; set; }
    public Doctor Doctor { get; set; } = null!;
    public int? DayNurseId { get; set; }
    public Nurse? DayNurse { get; set; }
    public int? NightNurseId { get; set; }
    public Nurse? NightNurse { get; set; }
    public DateTime AdmissionDate { get; set; } = DateTime.UtcNow;
    public DateTime? DischargeDate { get; set; }
    public string ReasonForAdmission { get; set; } = string.Empty;
    public string Diagnosis { get; set; } = string.Empty;
    public string PrescriptionNotes { get; set; } = string.Empty;
    public string VitalsSummary { get; set; } = string.Empty; // BP, Temp, Pulse, SpO2
    public string NursingNotes { get; set; } = string.Empty;
    public string Status { get; set; } = "Admitted"; // Admitted, Discharged
    public int DoctorVisitsCount { get; set; } = 1;
    public string MedicinesGiven { get; set; } = string.Empty;
    public string PaymentMode { get; set; } = "Cash";
    public bool IsPaymentConfirmed { get; set; }
    public decimal TotalBillAmount { get; set; }
    public List<IPNursingLog> NursingLogs { get; set; } = new();
}

public class PendingAdmission
{
    public int Id { get; set; }
    public int PatientId { get; set; }
    public Patient Patient { get; set; } = null!;
    public int DoctorId { get; set; }
    public Doctor Doctor { get; set; } = null!;
    public int? OPAppointmentId { get; set; }
    public string Diagnosis { get; set; } = string.Empty;
    public string PrescriptionNotes { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending"; // Pending, Admitted, Cancelled
    public DateTime RecommendedAt { get; set; } = DateTime.UtcNow;
    public DateTime? AdmittedAt { get; set; }
}

public class IPNursingLog
{
    public int Id { get; set; }
    public int IPAdmissionId { get; set; }
    public IPAdmission IPAdmission { get; set; } = null!;
    public string NurseName { get; set; } = string.Empty;
    public string Vitals { get; set; } = string.Empty;
    public string MedicineGivenNote { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
    public DateTime LoggedAt { get; set; } = DateTime.UtcNow;
}
