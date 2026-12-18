using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using HMS.Application.DTOs;
using HMS.Domain.Entities;
using HMS.Infrastructure.Data;

namespace HMS.API.Controllers;

[Authorize(Roles = "Admin,Manager,Doctor,Nurse,Reception,CashCounter")]
[ApiController]
[Route("api/[controller]")]
public class IPController : ControllerBase
{
    private readonly AppDbContext _db;

    public IPController(AppDbContext db) => _db = db;

    [HttpGet("rooms")]
    public async Task<IActionResult> GetRooms([FromQuery] string? floor, [FromQuery] string? wardType)
    {
        var activeRoomIds = await _db.IPAdmissions
            .Where(a => a.Status == "Admitted")
            .Select(a => a.RoomId)
            .Distinct()
            .ToListAsync();

        var allRooms = await _db.Rooms.ToListAsync();
        var repaired = false;
        foreach (var r in allRooms)
        {
            var expectedStatus = activeRoomIds.Contains(r.Id) ? "Occupied" : "Available";
            if (r.BedStatus != expectedStatus)
            {
                r.BedStatus = expectedStatus;
                repaired = true;
            }
        }
        if (repaired) await _db.SaveChangesAsync();

        var query = _db.Rooms.AsQueryable();

        var role = User.FindFirstValue(ClaimTypes.Role);
        var assignedFloor = User.FindFirstValue("AssignedFloor");
        if (role == "Nurse" && (assignedFloor == "1st Floor" || assignedFloor == "2nd Floor" || assignedFloor == "3rd Floor"))
        {
            query = query.Where(r => r.FloorNumber == assignedFloor);
        }

        if (!string.IsNullOrWhiteSpace(floor))
        {
            query = query.Where(r => r.FloorNumber == floor);
        }

        if (!string.IsNullOrWhiteSpace(wardType))
            query = query.Where(r => r.WardType == wardType);

        return Ok(await query.OrderBy(r => r.FloorNumber).ThenBy(r => r.RoomNumber).ToListAsync());
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPost("rooms")]
    public async Task<IActionResult> CreateRoom([FromBody] CreateRoomRequest req)
    {
        if (await _db.Rooms.AnyAsync(r => r.RoomNumber == req.RoomNumber))
            return BadRequest(new { message = "Room number already exists." });

        var room = new Room
        {
            FloorNumber = req.FloorNumber,
            RoomNumber = req.RoomNumber,
            WardType = req.WardType,
            BedStatus = "Available",
            DailyCharge = req.DailyCharge
        };
        _db.Rooms.Add(room);
        await _db.SaveChangesAsync();
        return Ok(room);
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPatch("rooms/{id}/status")]
    public async Task<IActionResult> UpdateRoomStatus(int id, [FromBody] UpdateRoomStatusRequest req)
    {
        var room = await _db.Rooms.FindAsync(id);
        if (room == null) return NotFound();
        room.BedStatus = req.BedStatus;
        await _db.SaveChangesAsync();
        return Ok(room);
    }

    [HttpGet("nurses/availability")]
    [HttpGet("/api/nurses/availability")]
    public async Task<IActionResult> GetNurseAvailability()
    {
        var today = DateTime.Now.Date;
        var diff = (7 + (today.DayOfWeek - DayOfWeek.Monday)) % 7;
        var monday = today.AddDays(-diff);

        var nurses = await _db.Nurses
            .Include(n => n.User)
            .Where(n => n.User.IsActive)
            .OrderBy(n => n.User.StaffCode)
            .ThenBy(n => n.User.FullName)
            .ToListAsync();

        var activeAdmissions = await _db.IPAdmissions
            .Include(i => i.Patient)
            .Include(i => i.Room)
            .Where(i => i.Status == "Admitted")
            .ToListAsync();

        var weekAllocations = await _db.DutyAllocations
            .Where(a => a.WeekStartDate >= monday && a.WeekStartDate < monday.AddDays(1))
            .ToListAsync();

        static string FormatStationLabel(DutyAllocation alloc)
        {
            if (alloc.StationType == "DoctorOP")
                return $"{alloc.StationLabel} â€¢ OP Room";
            if (alloc.StationType == "FloorWard")
                return $"{alloc.StationLabel} â€¢ Ward Duty";
            return alloc.StationLabel;
        }

        var result = nurses.Select(n =>
        {
            var dayAdmit = activeAdmissions.FirstOrDefault(a => a.DayNurseId == n.Id);
            var nightAdmit = activeAdmissions.FirstOrDefault(a => a.NightNurseId == n.Id);
            var dayRoster = weekAllocations.FirstOrDefault(a => a.UserId == n.UserId && a.ShiftType == "Day");
            var nightRoster = weekAllocations.FirstOrDefault(a => a.UserId == n.UserId && a.ShiftType == "Night");
            var isOnLeave = weekAllocations.Any(a =>
                a.LeaveDate.HasValue && a.LeaveDate.Value.Date == today && a.ReplacedStaffName == n.User.FullName);

            var daySubLabel = dayAdmit != null
                ? $"Room {dayAdmit.Room.RoomNumber} â€¢ {dayAdmit.Patient.FullName} (Day)"
                : dayRoster != null
                ? FormatStationLabel(dayRoster)
                : isOnLeave
                ? "On Leave Today"
                : null;

            var nightSubLabel = nightAdmit != null
                ? $"Room {nightAdmit.Room.RoomNumber} â€¢ {nightAdmit.Patient.FullName} (Night)"
                : nightRoster != null
                ? FormatStationLabel(nightRoster)
                : isOnLeave
                ? "On Leave Today"
                : null;

            var isDayAvailable = dayAdmit == null && dayRoster == null && !isOnLeave;
            var isNightAvailable = nightAdmit == null && nightRoster == null && !isOnLeave;

            return new
            {
                n.Id,
                n.UserId,
                StaffCode = n.User.StaffCode,
                FullName = n.User.FullName,
                n.AssignedFloor,
                n.LicenseNumber,
                IsOnLeave = isOnLeave,
                IsDayAvailable = isDayAvailable,
                IsNightAvailable = isNightAvailable,
                DaySubLabel = daySubLabel,
                NightSubLabel = nightSubLabel,
                PrimaryAssignmentLabel = daySubLabel ?? nightSubLabel,
                DayAssignment = dayAdmit != null
                    ? new
                    {
                        AdmissionId = dayAdmit.Id,
                        PatientName = dayAdmit.Patient.FullName,
                        PatientCode = dayAdmit.Patient.PatientCode,
                        RoomNumber = dayAdmit.Room.RoomNumber,
                        FloorNumber = dayAdmit.Room.FloorNumber,
                        Label = daySubLabel
                    }
                    : dayRoster != null
                    ? new
                    {
                        AdmissionId = 0,
                        PatientName = dayRoster.StationLabel,
                        PatientCode = dayRoster.StationType,
                        RoomNumber = dayRoster.StationLabel,
                        FloorNumber = dayRoster.StationType,
                        Label = daySubLabel
                    }
                    : null,
                NightAssignment = nightAdmit != null
                    ? new
                    {
                        AdmissionId = nightAdmit.Id,
                        PatientName = nightAdmit.Patient.FullName,
                        PatientCode = nightAdmit.Patient.PatientCode,
                        RoomNumber = nightAdmit.Room.RoomNumber,
                        FloorNumber = nightAdmit.Room.FloorNumber,
                        Label = nightSubLabel
                    }
                    : nightRoster != null
                    ? new
                    {
                        AdmissionId = 0,
                        PatientName = nightRoster.StationLabel,
                        PatientCode = nightRoster.StationType,
                        RoomNumber = nightRoster.StationLabel,
                        FloorNumber = nightRoster.StationType,
                        Label = nightSubLabel
                    }
                    : null
            };
        });

        return Ok(result);
    }

    [HttpGet("admissions")]
    public async Task<IActionResult> GetAdmissions([FromQuery] string? status)
    {
        var role = User.FindFirstValue(ClaimTypes.Role);
        var query = _db.IPAdmissions
            .Include(i => i.Patient)
            .Include(i => i.Room)
            .Include(i => i.Doctor).ThenInclude(d => d.User)
            .Include(i => i.DayNurse).ThenInclude(n => n!.User)
            .Include(i => i.NightNurse).ThenInclude(n => n!.User)
            .Include(i => i.NursingLogs)
            .AsQueryable();

        if (role == "Doctor")
        {
            var myDocId = int.Parse(User.FindFirstValue("DoctorId")!);
            query = query.Where(i => i.DoctorId == myDocId);
        }
        else if (role == "Nurse")
        {
            var assignedFloor = User.FindFirstValue("AssignedFloor");
            if (assignedFloor == "1st Floor" || assignedFloor == "2nd Floor" || assignedFloor == "3rd Floor")
            {
                query = query.Where(i => i.Room != null && i.Room.FloorNumber == assignedFloor);
            }
        }

        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(i => i.Status == status);

        var today = DateTime.Now.Date;
        var diff = (7 + (today.DayOfWeek - DayOfWeek.Monday)) % 7;
        var monday = today.AddDays(-diff);

        var floorAllocations = await _db.DutyAllocations
            .Include(a => a.User)
            .Where(a => a.WeekStartDate >= monday && a.WeekStartDate < monday.AddDays(1) && a.StationType == "FloorWard")
            .OrderBy(a => a.SlotNumber)
            .Select(a => new
            {
                a.UserId,
                a.StationKey,
                a.ShiftType,
                a.IsRelief,
                NurseName = a.User.FullName,
                StaffCode = a.User.StaffCode
            })
            .ToListAsync();

        List<string>? myNurseFloors = null;
        if (role == "Nurse")
        {
            myNurseFloors = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var myUserId)
                ? floorAllocations
                    .Where(f => f.UserId == myUserId)
                    .Select(f => f.StationKey)
                    .Distinct()
                    .ToList()
                : new List<string>();
        }

        var rawList = await query
            .OrderByDescending(i => i.AdmissionDate)
            .Select(i => new
            {
                i.Id,
                i.AdmissionDate,
                i.DischargeDate,
                i.ReasonForAdmission,
                AdmissionReason = i.ReasonForAdmission,
                i.Diagnosis,
                i.PrescriptionNotes,
                i.VitalsSummary,
                i.NursingNotes,
                NursingLogs = i.NursingLogs
                    .OrderByDescending(l => l.LoggedAt)
                    .Select(l => new
                    {
                        l.Id,
                        l.NurseName,
                        l.Vitals,
                        l.MedicineGivenNote,
                        l.Notes,
                        l.LoggedAt
                    }),
                i.Status,
                i.DoctorVisitsCount,
                MedicinesGiven = !string.IsNullOrEmpty(i.MedicinesGiven)
                    ? i.MedicinesGiven
                    : string.Join(", ", _db.PharmacySales
                        .Where(ps => ps.PatientId == i.PatientId && ps.SourceType == "IP" && ps.SaleDate >= i.AdmissionDate)
                        .Select(ps => ps.Medicine.Name)
                        .Distinct()),
                i.TotalBillAmount,
                PatientId = i.Patient.Id,
                PatientCode = i.Patient.PatientCode,
                PatientName = i.Patient.FullName,
                PatientAge = i.Patient.Age,
                PatientGender = i.Patient.Gender,
                PatientPhone = i.Patient.Phone,
                PatientAddress = i.Patient.Address,
                RoomId = i.Room.Id,
                i.Room.FloorNumber,
                i.Room.RoomNumber,
                i.Room.WardType,
                i.Room.DailyCharge,
                DoctorId = i.Doctor.Id,
                DoctorName = i.Doctor.User.FullName,
                DoctorQualification = i.Doctor.Qualification,
                DoctorCode = i.Doctor.Code,
                i.Doctor.Specialization,
                i.DayNurseId,
                DayNurseName = i.DayNurse != null ? i.DayNurse.User.FullName : null,
                i.NightNurseId,
                NightNurseName = i.NightNurse != null ? i.NightNurse.User.FullName : null
            })
            .ToListAsync();

        var list = rawList
            .Select(a => new
        {
            a.Id,
            a.AdmissionDate,
            a.DischargeDate,
            a.ReasonForAdmission,
            a.AdmissionReason,
            a.Diagnosis,
            a.PrescriptionNotes,
            a.VitalsSummary,
            a.NursingNotes,
            a.NursingLogs,
            a.Status,
            a.DoctorVisitsCount,
            a.MedicinesGiven,
            a.TotalBillAmount,
            a.PatientId,
            a.PatientCode,
            a.PatientName,
            a.PatientAge,
            a.PatientGender,
            a.PatientPhone,
            a.PatientAddress,
            a.RoomId,
            a.FloorNumber,
            a.RoomNumber,
            a.WardType,
            a.DailyCharge,
            a.DoctorId,
            a.DoctorName,
            a.DoctorQualification,
            a.DoctorCode,
            a.Specialization,
            a.DayNurseId,
            a.DayNurseName,
            a.NightNurseId,
            a.NightNurseName,
            FloorAssignedNurses = floorAllocations
                .Where(f => f.StationKey == a.FloorNumber || f.StationKey == a.WardType)
                .ToList()
        });

        return Ok(list);
    }

    [Authorize(Roles = "Admin,Manager,Reception")]
    [HttpPost("admissions")]
    public async Task<IActionResult> AdmitPatient([FromBody] CreateIPAdmissionRequest req)
    {
        var room = await _db.Rooms.FindAsync(req.RoomId);
        if (room == null) return BadRequest(new { message = "Room not found." });
        if (room.BedStatus != "Available") return BadRequest(new { message = "Selected room is not available." });

        var effectiveDoctorId = req.DoctorId;
        if (User.FindFirstValue(ClaimTypes.Role) == "Doctor")
        {
            var claimDocId = User.FindFirstValue("DoctorId");
            if (!string.IsNullOrEmpty(claimDocId) && int.TryParse(claimDocId, out var parsedDocId))
                effectiveDoctorId = parsedDocId;
        }

        var patient = await _db.Patients.FindAsync(req.PatientId);
        var doctor = await _db.Doctors.FindAsync(effectiveDoctorId);
        if (patient == null || doctor == null) return BadRequest(new { message = "Invalid patient or doctor." });

        var existingActive = await _db.IPAdmissions
            .Include(a => a.Room)
            .FirstOrDefaultAsync(a => a.PatientId == req.PatientId && a.Status == "Admitted");
        if (existingActive != null)
            return BadRequest(new { message = $"Patient is already admitted in Room {existingActive.Room.RoomNumber}." });

        if (req.DayNurseId.HasValue)
        {
            var dayBusy = await _db.IPAdmissions.AnyAsync(a => a.Status == "Admitted" && a.DayNurseId == req.DayNurseId.Value);
            if (dayBusy)
                return BadRequest(new { message = "Selected Day Shift Nurse is already assigned to another active patient." });
        }

        if (req.NightNurseId.HasValue)
        {
            var nightBusy = await _db.IPAdmissions.AnyAsync(a => a.Status == "Admitted" && a.NightNurseId == req.NightNurseId.Value);
            if (nightBusy)
                return BadRequest(new { message = "Selected Night Shift Nurse is already assigned to another active patient." });
        }

        var admission = new IPAdmission
        {
            PatientId = req.PatientId,
            RoomId = req.RoomId,
            DoctorId = effectiveDoctorId,
            DayNurseId = req.DayNurseId,
            NightNurseId = req.NightNurseId,
            AdmissionDate = DateTime.UtcNow,
            ReasonForAdmission = req.ReasonForAdmission ?? "",
            Diagnosis = req.Diagnosis ?? "",
            PrescriptionNotes = req.PrescriptionNotes ?? "",
            Status = "Admitted",
            VitalsSummary = "Pending initial vitals",
            NursingNotes = !string.IsNullOrWhiteSpace(req.PrescriptionNotes)
                ? req.PrescriptionNotes
                : "Admitted to ward"
        };

        room.BedStatus = "Occupied";
        _db.IPAdmissions.Add(admission);

        var matchingPendings = await _db.PendingAdmissions
            .Where(p => p.PatientId == req.PatientId && p.Status == "Pending")
            .ToListAsync();
        foreach (var p in matchingPendings)
        {
            p.Status = "Admitted";
            p.AdmittedAt = admission.AdmissionDate;
        }

        await _db.SaveChangesAsync();

        return Ok(admission);
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPut("admissions/{id}/nurses")]
    public async Task<IActionResult> ReassignNurses(int id, [FromBody] UpdateIPNursesRequest req)
    {
        var admission = await _db.IPAdmissions.FindAsync(id);
        if (admission == null) return NotFound(new { message = "Admission record not found." });
        if (admission.Status != "Admitted")
            return BadRequest(new { message = "Cannot reassign nurses for a discharged patient." });

        if (req.DayNurseId.HasValue)
        {
            var dayBusy = await _db.IPAdmissions.AnyAsync(a =>
                a.Id != id && a.Status == "Admitted" && a.DayNurseId == req.DayNurseId.Value);
            if (dayBusy)
                return BadRequest(new { message = "Selected Day Shift Nurse is already assigned to another active patient." });
        }

        if (req.NightNurseId.HasValue)
        {
            var nightBusy = await _db.IPAdmissions.AnyAsync(a =>
                a.Id != id && a.Status == "Admitted" && a.NightNurseId == req.NightNurseId.Value);
            if (nightBusy)
                return BadRequest(new { message = "Selected Night Shift Nurse is already assigned to another active patient." });
        }

        admission.DayNurseId = req.DayNurseId;
        admission.NightNurseId = req.NightNurseId;
        await _db.SaveChangesAsync();

        return Ok(admission);
    }

    [Authorize(Roles = "Admin,Manager,Doctor,Nurse")]
    [HttpPut("admissions/{id}/notes")]
    public async Task<IActionResult> UpdateClinicalNotes(int id, [FromBody] UpdateIPNotesRequest req)
    {
        var admission = await _db.IPAdmissions.Include(i => i.Room).FirstOrDefaultAsync(i => i.Id == id);
        if (admission == null) return NotFound(new { message = "Admission record not found." });

        var role = User.FindFirstValue(ClaimTypes.Role);
        if (role == "Doctor" && admission.DoctorId != int.Parse(User.FindFirstValue("DoctorId")!))
            return Forbid();

        admission.Diagnosis = req.Diagnosis;
        admission.VitalsSummary = req.VitalsSummary;
        admission.NursingNotes = req.NursingNotes;
        await _db.SaveChangesAsync();

        return Ok(admission);
    }

    [HttpGet("pending-admissions")]
    public async Task<IActionResult> GetPendingAdmissions()
    {
        var today = DateTime.Now.Date;
        var diff = (7 + (today.DayOfWeek - DayOfWeek.Monday)) % 7;
        var monday = today.AddDays(-diff);

        var opNurseAllocations = await _db.DutyAllocations
            .Include(a => a.User)
            .Where(a => a.WeekStartDate >= monday && a.WeekStartDate < monday.AddDays(1) && a.StationType == "DoctorOP")
            .OrderBy(a => a.SlotNumber)
            .Select(a => new
            {
                a.StationKey,
                a.UserId,
                NurseName = a.User.FullName,
                StaffCode = a.User.StaffCode,
                a.ShiftType
            })
            .ToListAsync();

        var rawPending = await _db.PendingAdmissions
            .Include(p => p.Patient)
            .Include(p => p.Doctor).ThenInclude(d => d.User)
            .Where(p => p.Status == "Pending")
            .OrderByDescending(p => p.RecommendedAt)
            .Select(p => new
            {
                p.Id,
                p.PatientId,
                PatientCode = p.Patient.PatientCode,
                PatientName = p.Patient.FullName,
                PatientAge = p.Patient.Age,
                PatientGender = p.Patient.Gender,
                p.DoctorId,
                DoctorName = p.Doctor.User.FullName,
                DoctorQualification = p.Doctor.Qualification,
                p.OPAppointmentId,
                p.Diagnosis,
                p.PrescriptionNotes,
                p.Status,
                p.RecommendedAt
            })
            .ToListAsync();

        var role = User.FindFirstValue(ClaimTypes.Role);
        var hasUserId = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var myUserId);
        var hasDocId = int.TryParse(User.FindFirstValue("DoctorId"), out var myDocId);

        var list = rawPending
            .Select(p =>
            {
                var assignedOpNurses = opNurseAllocations
                    .Where(n => n.StationKey == p.DoctorId.ToString())
                    .Select(n => new { n.UserId, n.NurseName, n.StaffCode, n.ShiftType })
                    .ToList();
                return new
                {
                    p.Id,
                    p.PatientId,
                    p.PatientCode,
                    p.PatientName,
                    p.PatientAge,
                    p.PatientGender,
                    p.DoctorId,
                    p.DoctorName,
                    p.DoctorQualification,
                    p.OPAppointmentId,
                    p.Diagnosis,
                    p.PrescriptionNotes,
                    Status = "Pending Room Allocation",
                    p.RecommendedAt,
                    AssignedOpNurses = assignedOpNurses
                };
            })
            .Where(p =>
            {
                if (role == "Nurse")
                    return hasUserId && p.AssignedOpNurses.Any(n => n.UserId == myUserId);
                if (role == "Doctor")
                    return hasDocId && p.DoctorId == myDocId;
                return true; // Admin & Manager see all
            })
            .ToList();

        return Ok(list);
    }

    [Authorize(Roles = "Admin,Manager,Nurse")]
    [HttpPost("pending-admissions/{id}/admit")]
    [HttpPut("pending-admissions/{id}/assign")]
    public async Task<IActionResult> AdmitFromPending(int id, [FromBody] AssignPendingAdmissionRequest req)
    {
        var pending = await _db.PendingAdmissions.FindAsync(id);
        if (pending == null) return NotFound(new { message = "Pending admission request not found." });
        if (pending.Status != "Pending") return BadRequest(new { message = "This admission request has already been processed." });

        var existingActive = await _db.IPAdmissions
            .Include(a => a.Room)
            .FirstOrDefaultAsync(a => a.PatientId == pending.PatientId && a.Status == "Admitted");
        if (existingActive != null)
            return BadRequest(new { message = $"Patient is already admitted in Room {existingActive.Room.RoomNumber}." });

        var room = await _db.Rooms.FindAsync(req.RoomId);
        if (room == null) return BadRequest(new { message = "Room not found." });
        if (room.BedStatus != "Available") return BadRequest(new { message = "Selected room is not available." });

        if (req.DayNurseId.HasValue)
        {
            var dayBusy = await _db.IPAdmissions.AnyAsync(a => a.Status == "Admitted" && a.DayNurseId == req.DayNurseId.Value);
            if (dayBusy)
                return BadRequest(new { message = "Selected Day Shift Nurse is already assigned to another active patient." });
        }

        if (req.NightNurseId.HasValue)
        {
            var nightBusy = await _db.IPAdmissions.AnyAsync(a => a.Status == "Admitted" && a.NightNurseId == req.NightNurseId.Value);
            if (nightBusy)
                return BadRequest(new { message = "Selected Night Shift Nurse is already assigned to another active patient." });
        }

        var now = DateTime.UtcNow;
        var today = DateTime.Now.Date;
        var diff = (7 + (today.DayOfWeek - DayOfWeek.Monday)) % 7;
        var monday = today.AddDays(-diff);

        var floorRosterNurses = await _db.DutyAllocations
            .Include(a => a.User)
            .Where(a => a.WeekStartDate >= monday && a.WeekStartDate < monday.AddDays(1)
                        && a.StationType == "FloorWard"
                        && (a.StationKey == room.FloorNumber || a.StationKey == room.WardType))
            .OrderBy(a => a.SlotNumber)
            .ToListAsync();

        int? resolvedDayNurseId = req.DayNurseId;
        int? resolvedNightNurseId = req.NightNurseId;

        if (!resolvedDayNurseId.HasValue)
        {
            var dayAlloc = floorRosterNurses.FirstOrDefault(f => f.ShiftType == "Day");
            if (dayAlloc != null)
            {
                var nurseEntity = await _db.Nurses.FirstOrDefaultAsync(n => n.UserId == dayAlloc.UserId);
                if (nurseEntity != null) resolvedDayNurseId = nurseEntity.Id;
            }
        }

        if (!resolvedNightNurseId.HasValue)
        {
            var nightAlloc = floorRosterNurses.FirstOrDefault(f => f.ShiftType == "Night");
            if (nightAlloc != null)
            {
                var nurseEntity = await _db.Nurses.FirstOrDefaultAsync(n => n.UserId == nightAlloc.UserId);
                if (nurseEntity != null) resolvedNightNurseId = nurseEntity.Id;
            }
        }

        var reason = !string.IsNullOrWhiteSpace(req.ReasonForAdmission) ? req.ReasonForAdmission : pending.Diagnosis;
        var rxNotes = !string.IsNullOrWhiteSpace(req.PrescriptionNotes) ? req.PrescriptionNotes : pending.PrescriptionNotes;

        var admission = new IPAdmission
        {
            PatientId = pending.PatientId,
            RoomId = req.RoomId,
            DoctorId = req.DoctorId ?? pending.DoctorId,
            DayNurseId = resolvedDayNurseId,
            NightNurseId = resolvedNightNurseId,
            AdmissionDate = now,
            ReasonForAdmission = reason,
            Diagnosis = pending.Diagnosis,
            PrescriptionNotes = rxNotes,
            Status = "Admitted",
            VitalsSummary = "Pending initial vitals",
            NursingNotes = !string.IsNullOrWhiteSpace(rxNotes) ? rxNotes : "Admitted to ward"
        };

        room.BedStatus = "Occupied";
        pending.Status = "Admitted";
        pending.AdmittedAt = now;

        var otherPendings = await _db.PendingAdmissions
            .Where(p => p.Id != pending.Id && p.PatientId == pending.PatientId && p.Status == "Pending")
            .ToListAsync();
        foreach (var op in otherPendings)
        {
            op.Status = "Admitted";
            op.AdmittedAt = now;
        }

        _db.IPAdmissions.Add(admission);
        await _db.SaveChangesAsync();

        return Ok(admission);
    }

    [Authorize(Roles = "Admin,Manager,Doctor,Nurse")]
    [HttpPost("admissions/{id}/nursing-notes")]
    public async Task<IActionResult> AddNursingLog(int id, [FromBody] AddIPNursingLogRequest req)
    {
        var admission = await _db.IPAdmissions.FindAsync(id);
        if (admission == null) return NotFound(new { message = "Admission record not found." });

        var nurseName = User.FindFirstValue("FullName") ?? User.Identity?.Name ?? "Nurse";
        var vitals = (req.Vitals ?? "").Trim();
        var medNote = !string.IsNullOrWhiteSpace(req.MedicineGivenNote)
            ? req.MedicineGivenNote.Trim()
            : (req.MedicinesGiven ?? "").Trim();
        var notes = !string.IsNullOrWhiteSpace(req.Notes)
            ? req.Notes.Trim()
            : (req.NursingNotes ?? "").Trim();

        var log = new IPNursingLog
        {
            IPAdmissionId = id,
            NurseName = nurseName,
            Vitals = vitals,
            MedicineGivenNote = medNote,
            Notes = notes,
            LoggedAt = DateTime.UtcNow
        };

        if (!string.IsNullOrWhiteSpace(log.Vitals))
            admission.VitalsSummary = log.Vitals;
        if (!string.IsNullOrWhiteSpace(log.Notes))
            admission.NursingNotes = log.Notes;

        _db.IPNursingLogs.Add(log);
        await _db.SaveChangesAsync();

        return Ok(new
        {
            log.Id,
            log.IPAdmissionId,
            log.NurseName,
            log.Vitals,
            log.MedicineGivenNote,
            log.Notes,
            log.LoggedAt
        });
    }

    [Authorize(Roles = "Admin,Manager,Nurse")]
    [HttpPut("admissions/{id}/assign-staff")]
    public async Task<IActionResult> AssignStaff(int id, [FromBody] AssignIPStaffRequest req)
    {
        var admission = await _db.IPAdmissions.FindAsync(id);
        if (admission == null) return NotFound(new { message = "Admission record not found." });
        if (admission.Status != "Admitted")
            return BadRequest(new { message = "Cannot assign staff for a discharged patient." });

        var doctor = await _db.Doctors.FindAsync(req.DoctorId);
        if (doctor == null)
            return BadRequest(new { message = "Selected doctor not found." });

        if (req.DayNurseId.HasValue)
        {
            var dayBusy = await _db.IPAdmissions.AnyAsync(a =>
                a.Id != id && a.Status == "Admitted" && a.DayNurseId == req.DayNurseId.Value);
            if (dayBusy)
                return BadRequest(new { message = "Selected Day Shift Nurse is already assigned to another active patient." });
        }

        if (req.NightNurseId.HasValue)
        {
            var nightBusy = await _db.IPAdmissions.AnyAsync(a =>
                a.Id != id && a.Status == "Admitted" && a.NightNurseId == req.NightNurseId.Value);
            if (nightBusy)
                return BadRequest(new { message = "Selected Night Shift Nurse is already assigned to another active patient." });
        }

        admission.DoctorId = req.DoctorId;
        admission.DayNurseId = req.DayNurseId;
        admission.NightNurseId = req.NightNurseId;
        await _db.SaveChangesAsync();

        return Ok(admission);
    }

    [Authorize(Roles = "Admin,Manager,Reception,CashCounter")]
    [HttpPut("admissions/{id}/draft-bill")]
    public async Task<IActionResult> SaveDraftDischargeBill(int id, [FromBody] DischargeIPRequest req)
    {
        var admission = await _db.IPAdmissions
            .Include(i => i.Room)
            .FirstOrDefaultAsync(i => i.Id == id);

        if (admission == null) return NotFound(new { message = "Admission record not found." });
        if (admission.Status == "Discharged") return BadRequest(new { message = "Patient is already discharged." });

        var visits = Math.Max(0, req.DoctorVisitsCount);
        var roomTotal = req.RoomRentTotal ?? (Math.Max(1, req.StayDays ?? 1) * admission.Room.DailyCharge);
        var visitTotal = req.DoctorVisitTotal ?? (visits * 200m);
        var totalBill = (req.TotalAmount ?? req.TotalAmountPaid) > 0
            ? (req.TotalAmount ?? req.TotalAmountPaid)
            : (roomTotal + visitTotal);

        admission.DoctorVisitsCount = visits;
        admission.MedicinesGiven = req.MedicinesGiven?.Trim() ?? "";
        admission.TotalBillAmount = totalBill;

        await _db.SaveChangesAsync();
        return Ok(new { admission.Id, admission.DoctorVisitsCount, admission.MedicinesGiven, admission.TotalBillAmount });
    }

    [Authorize(Roles = "Admin,Manager,Reception,CashCounter")]
    [HttpPost("admissions/{id}/discharge")]
    [HttpPost("/api/ip-admissions/{id}/discharge")]
    public async Task<IActionResult> DischargePatient(int id, [FromBody] DischargeIPRequest req)
    {
        if (!req.PaymentConfirmed)
            return BadRequest(new { message = "Payment must be confirmed before discharging the patient." });

        var admission = await _db.IPAdmissions
            .Include(i => i.Room)
            .Include(i => i.Patient)
            .FirstOrDefaultAsync(i => i.Id == id);

        if (admission == null) return NotFound(new { message = "Admission record not found." });
        if (admission.Status == "Discharged") return BadRequest(new { message = "Patient is already discharged." });

        var dischargeTime = DateTime.UtcNow;
        var days = req.StayDays.HasValue && req.StayDays.Value >= 1
            ? req.StayDays.Value
            : Math.Max(1, (int)Math.Ceiling((dischargeTime - admission.AdmissionDate).TotalDays));
        var visits = Math.Max(0, req.DoctorVisitsCount);
        var roomTotal = req.RoomRentTotal ?? (days * admission.Room.DailyCharge);
        var visitTotal = req.DoctorVisitTotal ?? (visits * 200m);
        var requestedTotal = req.TotalAmount ?? req.TotalAmountPaid;
        var totalBill = requestedTotal > 0 ? requestedTotal : (roomTotal + visitTotal);

        admission.DischargeDate = dischargeTime;
        admission.Status = "Discharged";
        admission.DoctorVisitsCount = visits;
        admission.MedicinesGiven = req.MedicinesGiven?.Trim() ?? "";
        admission.PaymentMode = string.IsNullOrWhiteSpace(req.PaymentMode) ? "Cash" : req.PaymentMode;
        admission.IsPaymentConfirmed = true;
        admission.TotalBillAmount = totalBill;
        if (!string.IsNullOrWhiteSpace(req.Notes))
            admission.NursingNotes += $" | Discharge: {req.Notes}";

        var room = admission.Room ?? await _db.Rooms.FindAsync(admission.RoomId);
        if (room != null)
        {
            var otherActiveInRoom = await _db.IPAdmissions.AnyAsync(a =>
                a.Id != id && a.RoomId == admission.RoomId && a.Status == "Admitted");
            if (!otherActiveInRoom)
                room.BedStatus = "Available";
        }

        var alreadyPaidInvoice = await _db.BillingInvoices.AnyAsync(b =>
            b.Category == "Discharge" && b.ReferenceId == admission.Id && b.PaymentStatus == "Paid");
        var alreadyInLedger = await _db.AccountsLedger.AnyAsync(a =>
            a.Category == "IP Discharge" && a.ReferenceId == admission.Id);
        if (!alreadyPaidInvoice && !alreadyInLedger)
        {
            _db.AccountsLedger.Add(new AccountsLedger
            {
                TransactionDate = dischargeTime,
                Category = "IP Discharge",
                ReferenceId = admission.Id,
                Description = $"IP Discharge Bill - {admission.Patient?.FullName ?? "Patient"} (Room {room?.RoomNumber ?? admission.RoomId.ToString()}, {days}d + {visits} visits, {admission.PaymentMode})",
                Amount = totalBill,
                Type = "Income",
                RecordedBy = User.Identity?.Name ?? "System"
            });
        }

        await _db.SaveChangesAsync();
        return Ok(new
        {
            admission.Id,
            days,
            doctorVisitsCount = visits,
            roomRentTotal = roomTotal,
            doctorVisitTotal = visitTotal,
            roomTotal,
            totalBill,
            admission.Status,
            admission.DoctorVisitsCount,
            admission.MedicinesGiven,
            admission.PaymentMode,
            admission.DischargeDate
        });
    }

    [Authorize(Roles = "Admin,Manager,Nurse,Doctor")]
    [HttpGet("admissions/{id}/medicine-requests")]
    public async Task<IActionResult> GetAdmissionMedicineRequests(int id)
    {
        var list = await _db.IPMedicineRequests
            .Where(r => r.AdmissionId == id)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        return Ok(list);
    }

    [Authorize(Roles = "Admin,Manager,Nurse")]
    [HttpPost("admissions/{id}/medicine-requests")]
    public async Task<IActionResult> CreateAdmissionMedicineRequest(int id, [FromBody] CreateIPMedicineRequestDto req)
    {
        var admission = await _db.IPAdmissions
            .Include(i => i.Patient)
            .Include(i => i.Room)
            .FirstOrDefaultAsync(i => i.Id == id);

        if (admission == null) return NotFound(new { message = "Admission not found." });
        if (req.Items == null || req.Items.Count == 0)
            return BadRequest(new { message = "Please add at least one medicine to request." });

        var nurseName = User.FindFirstValue(ClaimTypes.Name)
            ?? User.Identity?.Name
            ?? "Nurse";

        var itemsJson = System.Text.Json.JsonSerializer.Serialize(req.Items);

        var entity = new IPMedicineRequest
        {
            AdmissionId = admission.Id,
            PatientId = admission.PatientId,
            PatientCode = admission.Patient?.PatientCode ?? "",
            PatientName = admission.Patient?.FullName ?? "",
            RoomNumber = admission.Room?.RoomNumber ?? "",
            RequestedByNurseName = nurseName,
            ItemsJson = itemsJson,
            Notes = req.Notes?.Trim() ?? "",
            Status = "Pending",
            CreatedAt = DateTime.UtcNow
        };

        _db.IPMedicineRequests.Add(entity);
        await _db.SaveChangesAsync();

        return Ok(entity);
    }
}

public class IPMedicineRequestItemDto
{
    public int MedicineId { get; set; }
    public string MedicineName { get; set; } = string.Empty;
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public string BatchNo { get; set; } = string.Empty;
}

public class CreateIPMedicineRequestDto
{
    public List<IPMedicineRequestItemDto> Items { get; set; } = new();
    public string? Notes { get; set; }
}
