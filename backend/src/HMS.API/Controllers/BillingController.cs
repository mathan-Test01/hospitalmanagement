using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using HMS.Domain.Entities;
using HMS.Infrastructure.Data;

namespace HMS.API.Controllers;

[ApiController]
[Authorize]
[Route("api/billing")]
public class BillingController : ControllerBase
{
    private readonly AppDbContext _db;

    public BillingController(AppDbContext db) => _db = db;

    [Authorize(Roles = "Admin,Manager,Reception,CashCounter,Pharmacy,Nurse")]
    [HttpPost("invoices")]
    public async Task<IActionResult> CreateInvoice([FromBody] CreateBillingInvoiceRequest req)
    {
        if (req.Amount <= 0)
            return BadRequest(new { message = "Invoice amount must be greater than zero." });

        var category = string.IsNullOrWhiteSpace(req.Category) ? "Medicine" : req.Category.Trim();

        // Reuse existing Discharge invoice if already created for the same admission
        if (category == "Discharge" && req.ReferenceId.HasValue)
        {
            var existingPaid = await _db.BillingInvoices.FirstOrDefaultAsync(b =>
                b.Category == "Discharge" && b.ReferenceId == req.ReferenceId.Value && b.PaymentStatus == "Paid");
            if (existingPaid != null)
            {
                return Ok(existingPaid);
            }

            var existing = await _db.BillingInvoices.FirstOrDefaultAsync(b =>
                b.Category == "Discharge" && b.ReferenceId == req.ReferenceId.Value && b.PaymentStatus == "Pending");
            if (existing != null)
            {
                existing.ItemsSummary = req.ItemsSummary?.Trim() ?? existing.ItemsSummary;
                existing.ItemsJson = string.IsNullOrWhiteSpace(req.ItemsJson) ? existing.ItemsJson : req.ItemsJson;
                existing.Amount = req.Amount;
                await _db.SaveChangesAsync();
                return Ok(existing);
            }
        }

        int? resolvedPatientId = req.PatientId;
        var resolvedCode = req.PatientCode?.Trim().ToUpper() ?? "";
        var resolvedName = req.PatientName?.Trim() ?? "";

        if (!resolvedPatientId.HasValue && !string.IsNullOrWhiteSpace(resolvedCode))
        {
            var patient = await _db.Patients.FirstOrDefaultAsync(p => p.PatientCode.ToUpper() == resolvedCode);
            if (patient != null)
            {
                resolvedPatientId = patient.Id;
                if (string.IsNullOrWhiteSpace(resolvedName)) resolvedName = patient.FullName;
            }
        }

        var nextNum = 1001 + await _db.BillingInvoices.CountAsync();
        var billNo = $"BILL-{nextNum}";

        var createdBy = User.FindFirstValue(ClaimTypes.Name) ?? User.Identity?.Name ?? "Staff";

        var invoice = new BillingInvoice
        {
            BillNo = billNo,
            PatientId = resolvedPatientId,
            PatientCode = resolvedCode,
            PatientName = string.IsNullOrWhiteSpace(resolvedName) ? "Walk-in Patient" : resolvedName,
            Category = category,
            ReferenceId = req.ReferenceId,
            ItemsSummary = req.ItemsSummary?.Trim() ?? "",
            ItemsJson = string.IsNullOrWhiteSpace(req.ItemsJson) ? "[]" : req.ItemsJson,
            Amount = req.Amount,
            PaymentStatus = "Pending",
            PaymentMode = null,
            FulfillmentStatus = "AwaitingPayment",
            CreatedBy = createdBy,
            CreatedAt = DateTime.UtcNow
        };

        _db.BillingInvoices.Add(invoice);
        await _db.SaveChangesAsync();
        return Ok(invoice);
    }

    [Authorize(Roles = "Admin,Manager,Reception,CashCounter,Pharmacy,Accountant")]
    [HttpGet("invoices")]
    public async Task<IActionResult> GetInvoices([FromQuery] string? status, [FromQuery] string? category)
    {
        var query = _db.BillingInvoices.AsQueryable();

        if (!string.IsNullOrWhiteSpace(category) && category != "All")
            query = query.Where(b => b.Category == category);

        if (!string.IsNullOrWhiteSpace(status))
        {
            if (status.Equals("Pending", StringComparison.OrdinalIgnoreCase))
                query = query.Where(b => b.PaymentStatus == "Pending");
            else if (status.Equals("Paid", StringComparison.OrdinalIgnoreCase))
                query = query.Where(b => b.PaymentStatus == "Paid" && b.FulfillmentStatus != "Completed");
            else if (status.Equals("Completed", StringComparison.OrdinalIgnoreCase))
                query = query.Where(b => b.FulfillmentStatus == "Completed");
        }

        var items = await query
            .OrderByDescending(b => b.CreatedAt)
            .Take(100)
            .ToListAsync();

        var pendingCount = await _db.BillingInvoices.CountAsync(b => b.PaymentStatus == "Pending");
        return Ok(new { items, pendingCount });
    }

    [Authorize(Roles = "Admin,Manager,Reception,CashCounter")]
    [HttpPut("invoices/{id}/pay")]
    [HttpPost("invoices/{id}/pay")]
    public async Task<IActionResult> PayInvoice(int id, [FromBody] PayBillingInvoiceRequest req)
    {
        var invoice = await _db.BillingInvoices.FindAsync(id);
        if (invoice == null) return NotFound(new { message = "Invoice not found." });
        if (invoice.PaymentStatus == "Paid")
            return BadRequest(new { message = "Invoice is already paid." });

        var mode = string.IsNullOrWhiteSpace(req.PaymentMode) ? "Cash" : req.PaymentMode.Trim();
        var paidBy = User.FindFirstValue(ClaimTypes.Name) ?? User.Identity?.Name ?? "Billing";
        var now = DateTime.UtcNow;

        invoice.PaymentStatus = "Paid";
        invoice.PaymentMode = mode;
        invoice.FulfillmentStatus = "ReadyToFulfill";
        invoice.PaidBy = paidBy;
        invoice.PaidAt = now;

        var ledgerCat = invoice.Category switch
        {
            "Lab" => "Lab",
            "Discharge" => "IP Discharge",
            _ => "Pharmacy"
        };

        var alreadyInLedger = await _db.AccountsLedger.AnyAsync(a =>
            a.Category == ledgerCat &&
            (a.ReferenceId == invoice.Id ||
             (invoice.Category == "Discharge" && invoice.ReferenceId.HasValue && a.ReferenceId == invoice.ReferenceId.Value)));

        if (!alreadyInLedger)
        {
            _db.AccountsLedger.Add(new AccountsLedger
            {
                TransactionDate = now,
                Category = ledgerCat,
                ReferenceId = invoice.Id,
                Description = $"{invoice.BillNo} â€¢ {invoice.Category} ({invoice.PatientName}) [{mode}]",
                Amount = invoice.Amount,
                Type = "Income",
                RecordedBy = paidBy
            });
        }

        if (invoice.Category == "Discharge" && invoice.ReferenceId.HasValue)
        {
            var admission = await _db.IPAdmissions.FindAsync(invoice.ReferenceId.Value);
            if (admission != null)
            {
                admission.IsPaymentConfirmed = true;
                admission.PaymentMode = mode;
                admission.TotalBillAmount = invoice.Amount;
            }
        }

        await _db.SaveChangesAsync();
        return Ok(invoice);
    }

    [Authorize(Roles = "Admin,Manager,Reception,CashCounter,Pharmacy")]
    [HttpPut("invoices/{id}/complete")]
    public async Task<IActionResult> CompleteInvoice(int id)
    {
        var invoice = await _db.BillingInvoices.FindAsync(id);
        if (invoice == null) return NotFound(new { message = "Invoice not found." });
        if (invoice.PaymentStatus != "Paid")
            return BadRequest(new { message = "Payment must be received at Billing before fulfilling." });

        if (invoice.FulfillmentStatus == "Completed")
            return Ok(invoice);

        // Deduct medicine stock safely upon final handover
        if (invoice.Category == "Medicine" && !string.IsNullOrWhiteSpace(invoice.ItemsJson))
        {
            try
            {
                var items = JsonSerializer.Deserialize<List<InvoiceMedicineItem>>(invoice.ItemsJson,
                    new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                if (items != null)
                {
                    foreach (var it in items)
                    {
                        if (it.MedicineId > 0 && it.Quantity > 0)
                        {
                            var med = await _db.Medicines.FindAsync(it.MedicineId);
                            if (med != null)
                            {
                                med.StockQuantity = Math.Max(0, med.StockQuantity - it.Quantity);
                            }
                        }
                    }
                }
            }
            catch
            {
                // Ignore malformed JSON items
            }

            if (invoice.ReferenceId.HasValue)
            {
                var ipReq = await _db.IPMedicineRequests.FindAsync(invoice.ReferenceId.Value);
                if (ipReq != null && ipReq.Status != "Dispensed")
                {
                    ipReq.Status = "Dispensed";
                    ipReq.DispensedAt = DateTime.UtcNow;
                }
            }
        }

        invoice.FulfillmentStatus = "Completed";
        invoice.CompletedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok(invoice);
    }
}

public class CreateBillingInvoiceRequest
{
    public int? PatientId { get; set; }
    public string? PatientCode { get; set; }
    public string? PatientName { get; set; }
    public string Category { get; set; } = "Medicine";
    public int? ReferenceId { get; set; }
    public string? ItemsSummary { get; set; }
    public string? ItemsJson { get; set; }
    public decimal Amount { get; set; }
}

public class PayBillingInvoiceRequest
{
    public string PaymentMode { get; set; } = "Cash";
}

public class InvoiceMedicineItem
{
    public int MedicineId { get; set; }
    public int Quantity { get; set; }
}
