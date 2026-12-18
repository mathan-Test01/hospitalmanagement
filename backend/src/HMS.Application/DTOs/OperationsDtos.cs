namespace HMS.Application.DTOs;

public record CreateMedicineRequest(
    string Name,
    string BatchNo,
    string Category,
    DateTime ExpiryDate,
    decimal UnitPrice,
    int StockQuantity,
    int LowStockThreshold
);

public record UpdateMedicineStockRequest(int AddQuantity, decimal? UnitPrice);

public record DispenseMedicineRequest(
    int PatientId,
    int MedicineId,
    int? PrescribedByDoctorId,
    int Quantity,
    string SourceType,
    string Notes
);

public record PharmacySaleCartItemDto(int MedicineId, int Quantity);

public record CreatePharmacySaleRequest(
    string? PatientCode,
    string PatientName,
    string? PatientPhone,
    List<PharmacySaleCartItemDto> Items
);

public record CreateDutyRosterRequest(
    int UserId,
    string StaffRole,
    string? AssignedFloor,
    string ShiftType,
    DateTime DutyDate,
    string Notes
);

public record UpsertDutyAllocationRequest(
    DateTime WeekStartDate,
    string StationType,
    string StationKey,
    string StationLabel,
    int SlotNumber,
    int UserId,
    string ShiftType = "Day"
);

public record LeaveReassignAllocationRequest(
    int ReplacementUserId,
    DateTime? LeaveDate = null
);

public record CreateExpenseRequest(
    DateTime ExpenseDate,
    string Category,
    string Title,
    string Description,
    decimal Amount,
    string VendorName,
    string PaymentMode = "Cash"
);

public record CreateAmbulanceTripRequest(
    DateTime TripDate,
    string? PatientCode,
    string PatientName,
    string? PatientPhone,
    string RouteDetails,
    decimal AmountPaid,
    string PaymentMode = "Cash"
);

public record UpdateStaffSalaryRequest(decimal FixedMonthlySalary);

public record PaySalaryRequest(
    string YearMonth,
    string PaymentMode = "Bank Transfer"
);
