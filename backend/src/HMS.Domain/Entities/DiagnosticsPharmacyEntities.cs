namespace HMS.Domain.Entities;

public class Medicine
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string BatchNo { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public DateTime ExpiryDate { get; set; }
    public decimal UnitPrice { get; set; }
    public int StockQuantity { get; set; }
    public int LowStockThreshold { get; set; } = 20;
}

public class PharmacySale
{
    public int Id { get; set; }
    public string BillNumber { get; set; } = string.Empty;
    public int? PatientId { get; set; }
    public Patient? Patient { get; set; }
    public string? PatientCode { get; set; }
    public string PatientName { get; set; } = string.Empty;
    public string PatientPhone { get; set; } = string.Empty;
    public int? MedicineId { get; set; }
    public Medicine? Medicine { get; set; }
    public int? PrescribedByDoctorId { get; set; }
    public Doctor? PrescribedByDoctor { get; set; }
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal TotalAmount { get; set; }
    public string SourceType { get; set; } = "OP"; // OP, IP, Walk-in
    public DateTime SaleDate { get; set; } = DateTime.UtcNow;
    public string Notes { get; set; } = string.Empty;
    public ICollection<PharmacySaleItem> Items { get; set; } = new List<PharmacySaleItem>();
}

public class PharmacySaleItem
{
    public int Id { get; set; }
    public int PharmacySaleId { get; set; }
    public PharmacySale PharmacySale { get; set; } = null!;
    public int MedicineId { get; set; }
    public Medicine Medicine { get; set; } = null!;
    public string MedicineName { get; set; } = string.Empty;
    public string BatchNo { get; set; } = string.Empty;
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal LineTotal { get; set; }
}

public class IPMedicineRequest
{
    public int Id { get; set; }
    public int AdmissionId { get; set; }
    public int PatientId { get; set; }
    public string PatientCode { get; set; } = string.Empty;
    public string PatientName { get; set; } = string.Empty;
    public string RoomNumber { get; set; } = string.Empty;
    public string RequestedByNurseName { get; set; } = string.Empty;
    public string ItemsJson { get; set; } = "[]";
    public string Notes { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending"; // Pending, Dispensed, Cancelled
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? DispensedAt { get; set; }
}
