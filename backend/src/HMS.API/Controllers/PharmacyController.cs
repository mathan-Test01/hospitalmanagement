using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using HMS.Application.DTOs;
using HMS.Domain.Entities;
using HMS.Infrastructure.Data;

namespace HMS.API.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class PharmacyController : ControllerBase
{
    private readonly AppDbContext _db;

    public PharmacyController(AppDbContext db) => _db = db;

    [Authorize(Roles = "Admin,Manager,Nurse,Pharmacy")]
    [HttpGet("medicines")]
    [HttpGet("/api/medicines")]
    public async Task<IActionResult> GetMedicines([FromQuery] bool? lowStockOnly)
    {
        var query = _db.Medicines.AsQueryable();
        if (lowStockOnly == true)
            query = query.Where(m => m.StockQuantity <= m.LowStockThreshold);

        return Ok(await query.OrderBy(m => m.Name).ToListAsync());
    }

    [Authorize(Roles = "Admin,Manager,Pharmacy")]
    [HttpPost("medicines")]
    [HttpPost("/api/medicines")]
    public async Task<IActionResult> AddMedicine([FromBody] CreateMedicineRequest req)
    {
        var med = new Medicine
        {
            Name = req.Name.Trim(),
            BatchNo = req.BatchNo.Trim(),
            Category = req.Category.Trim(),
            ExpiryDate = req.ExpiryDate,
            UnitPrice = req.UnitPrice,
            StockQuantity = req.StockQuantity,
            LowStockThreshold = req.LowStockThreshold > 0 ? req.LowStockThreshold : 10
        };
        _db.Medicines.Add(med);
        await _db.SaveChangesAsync();
        return Ok(med);
    }

    [Authorize(Roles = "Admin,Manager,Pharmacy")]
    [HttpPut("medicines/{id}")]
    [HttpPut("/api/medicines/{id}")]
    public async Task<IActionResult> UpdateMedicine(int id, [FromBody] CreateMedicineRequest req)
    {
        var med = await _db.Medicines.FindAsync(id);
        if (med == null) return NotFound();

        med.Name = req.Name.Trim();
        med.BatchNo = req.BatchNo.Trim();
        med.Category = req.Category.Trim();
        med.ExpiryDate = req.ExpiryDate;
        med.UnitPrice = req.UnitPrice;
        med.StockQuantity = req.StockQuantity;
        med.LowStockThreshold = req.LowStockThreshold > 0 ? req.LowStockThreshold : 10;

        await _db.SaveChangesAsync();
        return Ok(med);
    }

    [Authorize(Roles = "Admin,Manager,Pharmacy")]
    [HttpDelete("medicines/{id}")]
    [HttpDelete("/api/medicines/{id}")]
    public async Task<IActionResult> DeleteMedicine(int id)
    {
        var med = await _db.Medicines.FindAsync(id);
        if (med == null) return NotFound();

        var hasSales = await _db.PharmacySaleItems.AnyAsync(i => i.MedicineId == id) ||
                       await _db.PharmacySales.AnyAsync(s => s.MedicineId == id);
        if (hasSales)
            return BadRequest(new { message = "Cannot delete medicine with existing sales history." });

        _db.Medicines.Remove(med);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [Authorize(Roles = "Admin,Manager,Pharmacy")]
    [HttpPut("medicines/{id}/stock")]
    [HttpPut("/api/medicines/{id}/stock")]
    public async Task<IActionResult> RestockMedicine(int id, [FromBody] UpdateMedicineStockRequest req)
    {
        var med = await _db.Medicines.FindAsync(id);
        if (med == null) return NotFound();

        med.StockQuantity += req.AddQuantity;
        if (req.UnitPrice.HasValue)
            med.UnitPrice = req.UnitPrice.Value;

        await _db.SaveChangesAsync();
        return Ok(med);
    }

    [Authorize(Roles = "Admin,Manager,Pharmacy")]
    [HttpGet("sales")]
    public async Task<IActionResult> GetSales([FromQuery] DateTime? date)
    {
        var query = _db.PharmacySales
            .Include(s => s.Patient)
            .Include(s => s.Items)
            .AsQueryable();

        if (date.HasValue)
        {
            var d = date.Value.Date;
            var next = d.AddDays(1);
            query = query.Where(s => s.SaleDate >= d && s.SaleDate < next);
        }

        var sales = await query
            .OrderByDescending(s => s.SaleDate)
            .Select(s => new
            {
                s.Id,
                BillNumber = !string.IsNullOrEmpty(s.BillNumber) ? s.BillNumber : $"PHM/ {1000 + s.Id}",
                s.SaleDate,
                PatientCode = s.PatientCode ?? (s.Patient != null ? s.Patient.PatientCode : null),
                PatientName = !string.IsNullOrEmpty(s.PatientName) ? s.PatientName : (s.Patient != null ? s.Patient.FullName : "Walk-in"),
                PatientPhone = !string.IsNullOrEmpty(s.PatientPhone) ? s.PatientPhone : (s.Patient != null ? s.Patient.Phone : ""),
                s.TotalAmount,
                s.SourceType,
                Items = s.Items.Select(i => new
                {
                    i.Id,
                    i.MedicineId,
                    i.MedicineName,
                    i.BatchNo,
                    i.Quantity,
                    i.UnitPrice,
                    i.LineTotal
                }).ToList()
            })
            .ToListAsync();

        return Ok(sales);
    }

    [Authorize(Roles = "Admin,Manager,Pharmacy")]
    [HttpPost("sales")]
    public async Task<IActionResult> CreateSale([FromBody] CreatePharmacySaleRequest req)
    {
        if (req.Items == null || req.Items.Count == 0)
            return BadRequest(new { message = "Please add at least one medicine to the bill." });

        if (string.IsNullOrWhiteSpace(req.PatientName))
            return BadRequest(new { message = "Patient name is required." });

        await using var tx = await _db.Database.BeginTransactionAsync();

        Patient? patient = null;
        if (!string.IsNullOrWhiteSpace(req.PatientCode))
        {
            var code = req.PatientCode.Trim().ToUpper();
            patient = await _db.Patients.FirstOrDefaultAsync(p => p.PatientCode.ToUpper() == code);
        }

        var saleItems = new List<PharmacySaleItem>();
        decimal grandTotal = 0m;

        // Group duplicate medicine IDs in the cart just in case
        var groupedItems = req.Items
            .GroupBy(x => x.MedicineId)
            .Select(g => new { MedicineId = g.Key, Quantity = g.Sum(x => x.Quantity) })
            .ToList();

        foreach (var item in groupedItems)
        {
            if (item.Quantity <= 0)
                return BadRequest(new { message = "Quantity must be greater than zero." });

            var med = await _db.Medicines.FirstOrDefaultAsync(m => m.Id == item.MedicineId);
            if (med == null)
                return BadRequest(new { message = $"Medicine ID {item.MedicineId} not found." });

            if (med.StockQuantity < item.Quantity)
                return BadRequest(new { message = $"Insufficient stock for {med.Name}. Available: {med.StockQuantity}" });

            // Automatic real-time stock deduction
            med.StockQuantity -= item.Quantity;

            var lineTotal = med.UnitPrice * item.Quantity;
            grandTotal += lineTotal;

            saleItems.Add(new PharmacySaleItem
            {
                MedicineId = med.Id,
                MedicineName = med.Name,
                BatchNo = med.BatchNo,
                Quantity = item.Quantity,
                UnitPrice = med.UnitPrice,
                LineTotal = lineTotal
            });
        }

        var sale = new PharmacySale
        {
            PatientId = patient?.Id,
            PatientCode = patient?.PatientCode ?? req.PatientCode?.Trim().ToUpper(),
            PatientName = req.PatientName.Trim(),
            PatientPhone = req.PatientPhone?.Trim() ?? patient?.Phone ?? "",
            TotalAmount = grandTotal,
            Quantity = saleItems.Sum(i => i.Quantity),
            UnitPrice = grandTotal,
            SourceType = patient != null ? "OP" : "Walk-in",
            SaleDate = DateTime.Now,
            Notes = $"Medicine Bill ({saleItems.Count} items)",
            Items = saleItems
        };

        _db.PharmacySales.Add(sale);
        await _db.SaveChangesAsync();

        sale.BillNumber = $"PHM/ {1000 + sale.Id}";
        await _db.SaveChangesAsync();

        _db.AccountsLedger.Add(new AccountsLedger
        {
            TransactionDate = DateTime.Now,
            Category = "Pharmacy",
            ReferenceId = sale.Id,
            Description = $"Pharmacy Bill {sale.BillNumber} - {sale.PatientName} ({saleItems.Count} items)",
            Amount = grandTotal,
            Type = "Income",
            RecordedBy = User.Identity?.Name ?? "System"
        });
        await _db.SaveChangesAsync();

        await tx.CommitAsync();

        return Ok(new
        {
            sale.Id,
            sale.BillNumber,
            sale.SaleDate,
            sale.PatientCode,
            sale.PatientName,
            sale.PatientPhone,
            sale.TotalAmount,
            Items = saleItems.Select(i => new
            {
                i.Id,
                i.MedicineId,
                i.MedicineName,
                i.BatchNo,
                i.Quantity,
                i.UnitPrice,
                i.LineTotal
            })
        });
    }

    [Authorize(Roles = "Admin,Manager,Pharmacy")]
    [HttpGet("ip-requests")]
    public async Task<IActionResult> GetIpMedicineRequests([FromQuery] string? status = "Pending")
    {
        var query = _db.IPMedicineRequests.AsQueryable();
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(r => r.Status == status);

        var list = await query
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        return Ok(list);
    }

    [Authorize(Roles = "Admin,Manager,Pharmacy")]
    [HttpPut("ip-requests/{id}/dispense")]
    public async Task<IActionResult> DispenseIpMedicineRequest(int id)
    {
        var req = await _db.IPMedicineRequests.FindAsync(id);
        if (req == null) return NotFound(new { message = "IP medicine request not found." });

        req.Status = "Dispensed";
        req.DispensedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(req);
    }
}
