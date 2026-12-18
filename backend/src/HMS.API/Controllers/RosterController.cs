using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using HMS.Application.DTOs;
using HMS.Domain.Entities;
using HMS.Infrastructure.Data;

namespace HMS.API.Controllers;

[Authorize(Roles = "Admin,Manager,Doctor,Nurse")]
[ApiController]
[Route("api/[controller]")]
public class RosterController : ControllerBase
{
    private readonly AppDbContext _db;

    public RosterController(AppDbContext db) => _db = db;

    private static DateTime GetWeekMonday(DateTime date)
    {
        var d = date.Date;
        var diff = (7 + (d.DayOfWeek - DayOfWeek.Monday)) % 7;
        return d.AddDays(-diff);
    }

    [HttpGet("allocations")]
    public async Task<IActionResult> GetWeeklyAllocations([FromQuery] DateTime? weekStart)
    {
        var monday = GetWeekMonday(weekStart ?? DateTime.Now);
        var sunday = monday.AddDays(6);

        // Backfill any active Doctor or Nurse users missing their profile row
        var missingDoctors = await _db.Users
            .Include(u => u.Role)
            .Where(u => u.IsActive && u.Role.Name == "Doctor" && !_db.Doctors.Any(d => d.UserId == u.Id))
            .ToListAsync();
        if (missingDoctors.Count > 0)
        {
            var docCount = await _db.Doctors.CountAsync();
            foreach (var u in missingDoctors)
            {
                docCount++;
                _db.Doctors.Add(new HMS.Domain.Entities.Doctor
                {
                    UserId = u.Id,
                    Code = $"DOC{docCount}",
                    Specialization = "General Medicine",
                    Qualification = "MBBS, MD"
                });
            }
            await _db.SaveChangesAsync();
        }

        var missingNurses = await _db.Users
            .Include(u => u.Role)
            .Where(u => u.IsActive && u.Role.Name == "Nurse" && !_db.Nurses.Any(n => n.UserId == u.Id))
            .ToListAsync();
        if (missingNurses.Count > 0)
        {
            foreach (var u in missingNurses)
            {
                _db.Nurses.Add(new HMS.Domain.Entities.Nurse
                {
                    UserId = u.Id,
                    AssignedFloor = "All Wards",
                    LicenseNumber = $"RN-{u.StaffCode}"
                });
            }
            await _db.SaveChangesAsync();
        }

        var allocations = await _db.DutyAllocations
            .Include(a => a.User).ThenInclude(u => u.Role)
            .Where(a => a.WeekStartDate >= monday && a.WeekStartDate < monday.AddDays(1))
            .OrderBy(a => a.StationType)
            .ThenBy(a => a.StationKey)
            .ThenBy(a => a.SlotNumber)
            .Select(a => new
            {
                a.Id,
                a.WeekStartDate,
                a.WeekEndDate,
                a.StationType,
                a.StationKey,
                a.StationLabel,
                a.SlotNumber,
                a.UserId,
                StaffCode = a.User.StaffCode,
                StaffName = a.User.FullName,
                RoleName = a.User.Role.Name,
                a.ShiftType,
                a.IsRelief,
                a.ReplacedStaffName,
                a.LeaveDate
            })
            .ToListAsync();

        var allNurses = await _db.Nurses
            .Include(n => n.User)
            .Where(n => n.User.IsActive)
            .OrderBy(n => n.User.FullName)
            .Select(n => new
            {
                n.Id,
                n.UserId,
                StaffCode = n.User.StaffCode,
                FullName = n.User.FullName
            })
            .ToListAsync();

        var assignedUserIds = allocations.Select(a => a.UserId).ToHashSet();
        var freeNurses = allNurses.Where(n => !assignedUserIds.Contains(n.UserId)).ToList();

        var doctors = await _db.Doctors
            .Include(d => d.User)
            .Where(d => d.User.IsActive)
            .OrderBy(d => d.User.FullName)
            .Select(d => new
            {
                d.Id,
                d.UserId,
                StaffCode = d.User.StaffCode,
                FullName = d.User.FullName,
                d.Qualification,
                d.Specialization
            })
            .ToListAsync();

        return Ok(new
        {
            weekStartDate = monday,
            weekEndDate = sunday,
            allocations,
            allNurses,
            freeNurses,
            doctors
        });
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPost("allocations")]
    public async Task<IActionResult> UpsertWeeklyAllocation([FromBody] UpsertDutyAllocationRequest req)
    {
        var monday = GetWeekMonday(req.WeekStartDate);
        var sunday = monday.AddDays(6);

        var existing = await _db.DutyAllocations.FirstOrDefaultAsync(a =>
            a.WeekStartDate >= monday && a.WeekStartDate < monday.AddDays(1) &&
            a.StationType == req.StationType &&
            a.StationKey == req.StationKey &&
            a.SlotNumber == req.SlotNumber);

        if (existing != null)
        {
            existing.UserId = req.UserId;
            existing.ShiftType = req.ShiftType;
            existing.StationLabel = req.StationLabel;
            existing.IsRelief = false;
            existing.ReplacedStaffName = null;
            existing.LeaveDate = null;
            existing.UpdatedAt = DateTime.Now;
        }
        else
        {
            _db.DutyAllocations.Add(new DutyAllocation
            {
                WeekStartDate = monday,
                WeekEndDate = sunday,
                StationType = req.StationType,
                StationKey = req.StationKey,
                StationLabel = req.StationLabel,
                SlotNumber = req.SlotNumber,
                UserId = req.UserId,
                ShiftType = req.ShiftType,
                UpdatedAt = DateTime.Now
            });
        }

        await _db.SaveChangesAsync();
        return Ok(new { message = "Weekly duty slot saved." });
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPost("allocations/copy-previous")]
    public async Task<IActionResult> CopyPreviousWeek([FromQuery] DateTime? weekStart)
    {
        var monday = GetWeekMonday(weekStart ?? DateTime.Now);
        var sunday = monday.AddDays(6);
        var prevMonday = monday.AddDays(-7);

        var prevAllocations = await _db.DutyAllocations
            .Where(a => a.WeekStartDate >= prevMonday && a.WeekStartDate < prevMonday.AddDays(1))
            .ToListAsync();

        if (!prevAllocations.Any())
            return BadRequest(new { message = "No duty allocations found in the previous week to copy." });

        var currentSlots = await _db.DutyAllocations
            .Where(a => a.WeekStartDate >= monday && a.WeekStartDate < monday.AddDays(1))
            .Select(a => new { a.StationType, a.StationKey, a.SlotNumber })
            .ToListAsync();

        var existingSet = currentSlots
            .Select(s => $"{s.StationType}|{s.StationKey}|{s.SlotNumber}")
            .ToHashSet();

        var copiedCount = 0;
        foreach (var prev in prevAllocations)
        {
            var key = $"{prev.StationType}|{prev.StationKey}|{prev.SlotNumber}";
            if (existingSet.Contains(key)) continue;

            _db.DutyAllocations.Add(new DutyAllocation
            {
                WeekStartDate = monday,
                WeekEndDate = sunday,
                StationType = prev.StationType,
                StationKey = prev.StationKey,
                StationLabel = prev.StationLabel,
                SlotNumber = prev.SlotNumber,
                UserId = prev.UserId,
                ShiftType = prev.ShiftType,
                IsRelief = false,
                ReplacedStaffName = null,
                LeaveDate = null,
                UpdatedAt = DateTime.Now
            });
            copiedCount++;
        }

        await _db.SaveChangesAsync();
        return Ok(new { message = $"Copied {copiedCount} assignments from previous week.", copiedCount });
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPost("allocations/{id}/leave-reassign")]
    public async Task<IActionResult> LeaveAndReassign(int id, [FromBody] LeaveReassignAllocationRequest req)
    {
        var allocation = await _db.DutyAllocations
            .Include(a => a.User)
            .FirstOrDefaultAsync(a => a.Id == id);
        if (allocation == null) return NotFound();

        var replacement = await _db.Users.FindAsync(req.ReplacementUserId);
        if (replacement == null) return BadRequest(new { message = "Replacement nurse not found." });

        var previousName = allocation.User.FullName;
        allocation.ReplacedStaffName = previousName;
        allocation.UserId = replacement.Id;
        allocation.IsRelief = true;
        allocation.LeaveDate = (req.LeaveDate ?? DateTime.Now).Date;
        allocation.UpdatedAt = DateTime.Now;

        await _db.SaveChangesAsync();
        return Ok(new
        {
            message = $"{replacement.FullName} assigned as Relief for {previousName}.",
            allocation.Id
        });
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpDelete("allocations/{id}")]
    public async Task<IActionResult> DeleteWeeklyAllocation(int id)
    {
        var item = await _db.DutyAllocations.FindAsync(id);
        if (item == null) return NotFound();
        _db.DutyAllocations.Remove(item);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Removed." });
    }
}
