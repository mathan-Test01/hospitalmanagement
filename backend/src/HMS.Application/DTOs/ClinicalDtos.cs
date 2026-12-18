namespace HMS.Application.DTOs;

public record CreatePatientRequest(
    string FullName,
    int Age,
    string Gender,
    string Phone,
    string Address,
    string? BloodGroup = ""
);

public record CreateOPAppointmentRequest(
    int? PatientId,
    string? PatientCode,
    CreatePatientRequest? NewPatient,
    int DoctorId,
    DateTime? AppointmentDate,
    string? Symptoms = "",
    string? PaymentMode = "Cash"
);

public record UpdateOPConsultationRequest(
    string? Status,
    string Diagnosis,
    string PrescriptionNotes,
    bool RecommendIp = false
);

public record CreateRoomRequest(
    string FloorNumber,
    string RoomNumber,
    string WardType,
    decimal DailyCharge
);

public record UpdateRoomStatusRequest(string BedStatus);

public record CreateIPAdmissionRequest(
    int PatientId,
    int RoomId,
    int DoctorId,
    int? DayNurseId = null,
    int? NightNurseId = null,
    string? ReasonForAdmission = "",
    string? Diagnosis = "",
    string? PrescriptionNotes = ""
);

public record AssignPendingAdmissionRequest(
    int RoomId,
    int? DoctorId = null,
    int? DayNurseId = null,
    int? NightNurseId = null,
    string? ReasonForAdmission = null,
    string? PrescriptionNotes = null
);

public record AssignIPStaffRequest(
    int DoctorId,
    int? DayNurseId = null,
    int? NightNurseId = null
);

public record AddIPNursingLogRequest(
    string? Vitals = "",
    string? MedicineGivenNote = "",
    string? MedicinesGiven = "",
    string? Notes = "",
    string? NursingNotes = ""
);

public record UpdateIPNursesRequest(
    int? DayNurseId,
    int? NightNurseId
);

public record UpdateIPNotesRequest(
    string Diagnosis,
    string VitalsSummary,
    string NursingNotes
);

public record DischargeIPRequest(
    int DoctorVisitsCount = 1,
    string? MedicinesGiven = "",
    decimal TotalAmountPaid = 0,
    string PaymentMode = "Cash",
    bool PaymentConfirmed = false,
    string? Notes = "",
    int? StayDays = null,
    decimal? RoomRentTotal = null,
    decimal? DoctorVisitTotal = null,
    decimal? TotalAmount = null
);
