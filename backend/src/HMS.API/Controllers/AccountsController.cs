using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using HMS.Application.DTOs;
using HMS.Domain.Entities;
using HMS.Infrastructure.Data;

namespace HMS.API.Controllers;

[Authorize(Roles = "Admin,Manager,Accountant")]
[ApiController]
[Route("api/[controller]")]
public class AccountsController : ControllerBase
{
    private readonly AppDbContext _db;

    public AccountsController(AppDbContext db) => _db = db;

    [HttpGet("ledger")]
    public async Task<IActionResult> GetLedger([FromQuery] string? category, [FromQuery] DateTime? date, [FromQuery] string? month)
    {
        var query = _db.AccountsLedger.AsQueryable();

        if (!string.IsNullOrWhiteSpace(category))
            query = query.Where(a => a.Category == category);

        if (date.HasValue)
        {
            var d = date.Value.Date;
            query = query.Where(a => a.TransactionDate >= d && a.TransactionDate < d.AddDays(1));
        }
        else if (!string.IsNullOrWhiteSpace(month) && DateTime.TryParse($"{month}-01", out var mStart))
        {
            var mEnd = mStart.AddMonths(1);
            query = query.Where(a => a.TransactionDate >= mStart && a.TransactionDate < mEnd);
        }

        return Ok(await query.OrderByDescending(a => a.TransactionDate).ToListAsync());
    }

    [HttpGet("expenses")]
    public async Task<IActionResult> GetExpenses([FromQuery] string? category, [FromQuery] DateTime? date, [FromQuery] string? month)
    {
        var query = _db.Expenses.AsQueryable();

        if (!string.IsNullOrWhiteSpace(category))
            query = query.Where(e => e.Category == category);

        if (date.HasValue)
        {
            var d = date.Value.Date;
            query = query.Where(e => e.ExpenseDate >= d && e.ExpenseDate < d.AddDays(1));
        }
        else if (!string.IsNullOrWhiteSpace(month) && DateTime.TryParse($"{month}-01", out var mStart))
        {
            var mEnd = mStart.AddMonths(1);
            query = query.Where(e => e.ExpenseDate >= mStart && e.ExpenseDate < mEnd);
        }

        return Ok(await query.OrderByDescending(e => e.ExpenseDate).ToListAsync());
    }

    [HttpPost("expenses")]
    public async Task<IActionResult> AddExpense([FromBody] CreateExpenseRequest req)
    {
        var expense = new Expense
        {
            ExpenseDate = req.ExpenseDate,
            Category = req.Category,
            Title = string.IsNullOrWhiteSpace(req.Title) ? req.Category : req.Title.Trim(),
            Description = req.Description.Trim(),
            Amount = req.Amount,
            VendorName = req.VendorName.Trim(),
            PaymentMode = string.IsNullOrWhiteSpace(req.PaymentMode) ? "Cash" : req.PaymentMode,
            RecordedBy = User.Identity?.Name ?? "System"
        };
        _db.Expenses.Add(expense);
        await _db.SaveChangesAsync();
        return Ok(expense);
    }

    [HttpPut("expenses/{id}")]
    public async Task<IActionResult> UpdateExpense(int id, [FromBody] CreateExpenseRequest req)
    {
        var expense = await _db.Expenses.FindAsync(id);
        if (expense == null) return NotFound();

        expense.ExpenseDate = req.ExpenseDate;
        expense.Category = req.Category;
        expense.Title = string.IsNullOrWhiteSpace(req.Title) ? req.Category : req.Title.Trim();
        expense.Description = req.Description.Trim();
        expense.Amount = req.Amount;
        expense.VendorName = req.VendorName.Trim();
        expense.PaymentMode = string.IsNullOrWhiteSpace(req.PaymentMode) ? "Cash" : req.PaymentMode;

        await _db.SaveChangesAsync();
        return Ok(expense);
    }

    [Authorize(Roles = "Admin,Manager,Accountant")]
    [HttpDelete("expenses/{id}")]
    public async Task<IActionResult> DeleteExpense(int id)
    {
        var expense = await _db.Expenses.FindAsync(id);
        if (expense == null) return NotFound();

        _db.Expenses.Remove(expense);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("summary")]
    public async Task<IActionResult> GetFinancialSummary([FromQuery] DateTime? date, [FromQuery] string? month)
    {
        var targetDate = (date ?? DateTime.Now).Date;
        var nextDate = targetDate.AddDays(1);

        var monthStart = !string.IsNullOrWhiteSpace(month) && DateTime.TryParse($"{month}-01", out var parsed)
            ? parsed.Date
            : new DateTime(targetDate.Year, targetDate.Month, 1);
        var monthEnd = monthStart.AddMonths(1);

        var ledger = await _db.AccountsLedger.ToListAsync();
        var expenses = await _db.Expenses.ToListAsync();

        var todayIncome = ledger
            .Where(l => l.TransactionDate >= targetDate && l.TransactionDate < nextDate)
            .Sum(l => l.Amount);
        var todayExpense = expenses
            .Where(e => e.ExpenseDate >= targetDate && e.ExpenseDate < nextDate)
            .Sum(e => e.Amount);

        var monthIncome = ledger
            .Where(l => l.TransactionDate >= monthStart && l.TransactionDate < monthEnd)
            .Sum(l => l.Amount);
        var monthExpense = expenses
            .Where(e => e.ExpenseDate >= monthStart && e.ExpenseDate < monthEnd)
            .Sum(e => e.Amount);

        var totalIncome = ledger.Sum(l => l.Amount);
        var totalExpenses = expenses.Sum(e => e.Amount);

        return Ok(new
        {
            targetDate = targetDate.ToString("yyyy-MM-dd"),
            month = monthStart.ToString("yyyy-MM"),
            todayIncome,
            todayExpense,
            todayNet = todayIncome - todayExpense,
            monthIncome,
            monthExpense,
            monthNet = monthIncome - monthExpense,
            totalIncome,
            totalExpenses,
            netBalance = totalIncome - totalExpenses
        });
    }

    // --- Ambulance Usage & Patient Payment ---
    [HttpGet("/api/ambulance-trips")]
    public async Task<IActionResult> GetAmbulanceTrips()
    {
        return Ok(await _db.AmbulanceTrips.OrderByDescending(t => t.TripDate).ToListAsync());
    }

    [HttpPost("/api/ambulance-trips")]
    public async Task<IActionResult> CreateAmbulanceTrip([FromBody] CreateAmbulanceTripRequest req)
    {
        var trip = new AmbulanceTrip
        {
            TripDate = req.TripDate,
            PatientCode = req.PatientCode?.Trim().ToUpper(),
            PatientName = req.PatientName.Trim(),
            PatientPhone = req.PatientPhone?.Trim() ?? "",
            RouteDetails = req.RouteDetails.Trim(),
            AmountPaid = req.AmountPaid,
            PaymentMode = string.IsNullOrWhiteSpace(req.PaymentMode) ? "Cash" : req.PaymentMode,
            RecordedBy = User.Identity?.Name ?? "System"
        };

        _db.AmbulanceTrips.Add(trip);
        await _db.SaveChangesAsync();

        _db.AccountsLedger.Add(new AccountsLedger
        {
            TransactionDate = req.TripDate,
            Category = "Ambulance",
            ReferenceId = trip.Id,
            Description = $"Ambulance Trip - {trip.PatientName} ({trip.RouteDetails}, {trip.PaymentMode})",
            Amount = trip.AmountPaid,
            Type = "Income",
            RecordedBy = User.Identity?.Name ?? "System"
        });
        await _db.SaveChangesAsync();

        return Ok(trip);
    }

    // --- Fixed Staff Salary Setup & Monthly Payout ---
    [HttpGet("/api/salaries")]
    public async Task<IActionResult> GetSalaries([FromQuery] string? month)
    {
        var targetMonth = string.IsNullOrWhiteSpace(month) ? DateTime.Now.ToString("yyyy-MM") : month;

        var users = await _db.Users
            .Include(u => u.Role)
            .Where(u => u.IsActive)
            .OrderBy(u => u.Id)
            .ToListAsync();

        var fixedSalaries = await _db.StaffSalaries.ToDictionaryAsync(s => s.UserId, s => s.FixedMonthlySalary);
        var monthPayments = await _db.SalaryPayments
            .Where(p => p.YearMonth == targetMonth)
            .ToDictionaryAsync(p => p.UserId, p => p);

        var result = users.Select(u =>
        {
            fixedSalaries.TryGetValue(u.Id, out var fixedAmt);
            monthPayments.TryGetValue(u.Id, out var payment);
            return new
            {
                UserId = u.Id,
                u.StaffCode,
                u.FullName,
                Role = u.Role.Name,
                FixedMonthlySalary = fixedAmt,
                YearMonth = targetMonth,
                IsPaid = payment != null,
                PaidAmount = payment?.AmountPaid ?? 0m,
                PaymentDate = payment?.PaymentDate,
                PaymentMode = payment?.PaymentMode
            };
        });

        return Ok(result);
    }

    [Authorize(Roles = "Admin,Manager,Accountant")]
    [HttpPut("/api/salaries/{userId}")]
    public async Task<IActionResult> UpdateFixedSalary(int userId, [FromBody] UpdateStaffSalaryRequest req)
    {
        var user = await _db.Users.FindAsync(userId);
        if (user == null) return NotFound();

        var existing = await _db.StaffSalaries.FirstOrDefaultAsync(s => s.UserId == userId);
        if (existing == null)
        {
            existing = new StaffSalary
            {
                UserId = userId,
                FixedMonthlySalary = req.FixedMonthlySalary,
                UpdatedAt = DateTime.Now
            };
            _db.StaffSalaries.Add(existing);
        }
        else
        {
            existing.FixedMonthlySalary = req.FixedMonthlySalary;
            existing.UpdatedAt = DateTime.Now;
        }

        await _db.SaveChangesAsync();
        return Ok(existing);
    }

    [HttpPost("/api/salaries/{userId}/pay")]
    public async Task<IActionResult> PaySalary(int userId, [FromBody] PaySalaryRequest req)
    {
        var user = await _db.Users.FindAsync(userId);
        if (user == null) return NotFound();

        var targetMonth = string.IsNullOrWhiteSpace(req.YearMonth) ? DateTime.Now.ToString("yyyy-MM") : req.YearMonth;
        if (await _db.SalaryPayments.AnyAsync(p => p.UserId == userId && p.YearMonth == targetMonth))
            return BadRequest(new { message = $"Salary for {targetMonth} is already marked Paid for {user.FullName}." });

        var salary = await _db.StaffSalaries.FirstOrDefaultAsync(s => s.UserId == userId);
        if (salary == null || salary.FixedMonthlySalary <= 0)
            return BadRequest(new { message = "Please set a Fixed Monthly Salary (> 0) before marking Paid." });

        var expenseDate = DateTime.TryParse($"{targetMonth}-01", out var mDate)
            ? (mDate.Month == DateTime.Now.Month && mDate.Year == DateTime.Now.Year ? DateTime.Now : mDate)
            : DateTime.Now;

        var payment = new SalaryPayment
        {
            UserId = userId,
            YearMonth = targetMonth,
            AmountPaid = salary.FixedMonthlySalary,
            PaymentDate = DateTime.Now,
            PaymentMode = string.IsNullOrWhiteSpace(req.PaymentMode) ? "Bank Transfer" : req.PaymentMode,
            Status = "Paid",
            RecordedBy = User.Identity?.Name ?? "System"
        };
        _db.SalaryPayments.Add(payment);

        _db.Expenses.Add(new Expense
        {
            ExpenseDate = expenseDate,
            Category = "Staff Salaries",
            Title = $"Salary ({targetMonth}) - {user.FullName}",
            Description = $"Monthly salary payout for {user.FullName} ({user.StaffCode}) - {targetMonth}",
            Amount = salary.FixedMonthlySalary,
            VendorName = user.FullName,
            PaymentMode = payment.PaymentMode,
            RecordedBy = User.Identity?.Name ?? "System"
        });

        await _db.SaveChangesAsync();
        return Ok(payment);
    }
}
