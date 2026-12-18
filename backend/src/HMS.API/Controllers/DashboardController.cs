using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using HMS.Infrastructure.Data;

namespace HMS.API.Controllers;

[Authorize(Roles = "Admin,Manager,Doctor,Nurse,Reception,CashCounter,Pharmacy,Accountant")]
[ApiController]
[Route("api/[controller]")]
public class DashboardController : ControllerBase
{
    private readonly AppDbContext _db;

    public DashboardController(AppDbContext db) => _db = db;

    [HttpGet("summary")]
    public async Task<IActionResult> GetSummary()
    {
        var role = User.FindFirstValue(ClaimTypes.Role);
        var today = DateTime.UtcNow.Date;
        var tomorrow = today.AddDays(1);

        var opQuery = _db.OPAppointments.Where(o => o.AppointmentDate >= today && o.AppointmentDate < tomorrow);
        var ipQuery = _db.IPAdmissions.Include(i => i.Room).Where(i => i.Status == "Admitted");

        if (role == "Doctor")
        {
            var docId = int.Parse(User.FindFirstValue("DoctorId")!);
            opQuery = opQuery.Where(o => o.DoctorId == docId);
            ipQuery = ipQuery.Where(i => i.DoctorId == docId);
        }

        var todayOpCount = await opQuery.CountAsync();
        var waitingOpCount = await opQuery.CountAsync(o => o.Status != "Completed");
        var activeIpCount = await ipQuery.CountAsync();

        var totalRooms = await _db.Rooms.CountAsync();
        var availableRooms = await _db.Rooms.CountAsync(r => r.BedStatus == "Available");
        var lowStockMeds = await _db.Medicines.CountAsync(m => m.StockQuantity <= m.LowStockThreshold);

        decimal totalIncome = 0;
        decimal totalExpenses = 0;
        if (role is "Admin" or "Manager")
        {
            totalIncome = await _db.AccountsLedger.SumAsync(a => a.Amount);
            totalExpenses = await _db.Expenses.SumAsync(e => e.Amount);
        }

        var (totalNurses, availableNurses, assignedNurses, onLeaveNurses) = await ComputeNurseStatsAsync();

        return Ok(new
        {
            role,
            assignedFloor = User.FindFirstValue("AssignedFloor"),
            todayOpCount,
            waitingOpCount,
            activeIpCount,
            totalRooms,
            availableRooms,
            lowStockMeds,
            totalIncome,
            totalExpenses,
            netBalance = totalIncome - totalExpenses,
            totalNurses,
            availableNurses,
            assignedNurses,
            onLeaveNurses
        });
    }

    [Authorize(Roles = "Admin,Manager,Doctor,Nurse,Reception")]
    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        var (totalNurses, availableNurses, assignedNurses, onLeaveNurses) = await ComputeNurseStatsAsync();
        return Ok(new
        {
            totalNurses,
            availableNurses,
            assignedNurses,
            onLeaveNurses
        });
    }

    private async Task<(int Total, int Available, int Assigned, int OnLeave)> ComputeNurseStatsAsync()
    {
        var today = DateTime.Now.Date;
        var diff = (7 + (today.DayOfWeek - DayOfWeek.Monday)) % 7;
        var monday = today.AddDays(-diff);

        var nurses = await _db.Nurses
            .Include(n => n.User)
            .Where(n => n.User.IsActive)
            .ToListAsync();

        var activeAdmissions = await _db.IPAdmissions
            .Where(i => i.Status == "Admitted")
            .Select(i => new { i.DayNurseId, i.NightNurseId })
            .ToListAsync();

        var weekAllocations = await _db.DutyAllocations
            .Where(a => a.WeekStartDate >= monday && a.WeekStartDate < monday.AddDays(1))
            .Select(a => new { a.UserId, a.LeaveDate, a.ReplacedStaffName })
            .ToListAsync();

        int available = 0;
        int assigned = 0;
        int onLeave = 0;

        foreach (var n in nurses)
        {
            var isLeave = weekAllocations.Any(a =>
                a.LeaveDate.HasValue && a.LeaveDate.Value.Date == today && a.ReplacedStaffName == n.User.FullName);
            if (isLeave)
            {
                onLeave++;
                continue;
            }

            var hasIp = activeAdmissions.Any(a => a.DayNurseId == n.Id || a.NightNurseId == n.Id);
            var hasRoster = weekAllocations.Any(a => a.UserId == n.UserId);
            if (hasIp || hasRoster)
                assigned++;
            else
                available++;
        }

        return (nurses.Count, available, assigned, onLeave);
    }
}
