using System.Security.Claims;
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
public class OPController : ControllerBase
{
    private const decimal DefaultConsultingFee = 200.00m;
    private readonly AppDbContext _db;

    public OPController(AppDbContext db) => _db = db;

    [Authorize(Roles = "Admin,Manager,Doctor,Reception")]
    [HttpGet("doctors")]
    public async Task<IActionResult> GetDoctors()
    {
        var today = DateTime.Now.Date;
        var diff = (7 + (today.DayOfWeek - DayOfWeek.Monday)) % 7;
        var monday = today.AddDays(-diff);

        var opNurses = await _db.DutyAllocations
            .Include(a => a.User)
            .Where(a => a.WeekStartDate >= monday && a.WeekStartDate < monday.AddDays(1) && a.StationType == "DoctorOP")
            .OrderBy(a => a.SlotNumber)
            .Select(a => new
            {
                a.StationKey,
                a.SlotNumber,
                a.ShiftType,
                a.IsRelief,
                a.ReplacedStaffName,
                NurseName = a.User.FullName,
                StaffCode = a.User.StaffCode
            })
            .ToListAsync();

        var doctors = await _db.Doctors
            .Include(d => d.User)
            .Where(d => d.User.IsActive)
            .Select(d => new
            {
                d.Id,
                d.Code,
                FullName = d.User.FullName,
                d.Specialization,
                d.Qualification,
                ConsultationFee = DefaultConsultingFee
            })
            .ToListAsync();

        var enriched = doctors.Select(d => new
        {
            d.Id,
            d.Code,
            d.FullName,
            d.Specialization,
            d.Qualification,
            d.ConsultationFee,
            AssignedOpNurses = opNurses
                .Where(n => n.StationKey == d.Id.ToString())
                .ToList()
        });

        return Ok(enriched);
    }

    [Authorize(Roles = "Admin,Manager,Doctor,Nurse,Reception,CashCounter,Pharmacy,Accountant")]
    [HttpGet("patients")]
    [HttpGet("/api/patients")]
    public async Task<IActionResult> GetPatients(
        [FromQuery] string? search,
        [FromQuery] string? q,
        [FromQuery] string? code,
        [FromQuery] string? patientId)
    {
        var raw = search ?? q ?? code ?? patientId;
        var query = _db.Patients.AsQueryable();
        if (!string.IsNullOrWhiteSpace(raw))
        {
            var term = raw.Trim().ToLower();
            var isNumericId = int.TryParse(term, out var idNum);
            query = query.Where(p =>
                p.PatientCode.ToLower().Contains(term) ||
                p.FullName.ToLower().Contains(term) ||
                p.Phone.Contains(term) ||
                (isNumericId && p.Id == idNum));
        }
        return Ok(await query.OrderByDescending(p => p.Id).ToListAsync());
    }

    [Authorize(Roles = "Admin,Manager,Doctor,Nurse,Reception,CashCounter,Pharmacy,Accountant")]
    [HttpGet("/api/patients/by-code/{patientCode}")]
    [HttpGet("patients/by-code/{patientCode}")]
    public async Task<IActionResult> GetPatientByCode(string patientCode)
    {
        var code = patientCode.Trim().ToUpper();
        var patient = await _db.Patients
            .FirstOrDefaultAsync(p => p.PatientCode.ToUpper() == code);

        if (patient == null)
            return NotFound(new { message = "Patient ID not found." });

        return Ok(new
        {
            patient.Id,
            patient.PatientCode,
            patient.MrdNumber,
            patient.FullName,
            patient.Age,
            patient.Gender,
            patient.Phone,
            patient.Address
        });
    }

    [Authorize(Roles = "Admin,Manager,Doctor,Reception")]
    [HttpGet("appointments")]
    public async Task<IActionResult> GetAppointments([FromQuery] DateTime? date, [FromQuery] int? doctorId, [FromQuery] bool allDates = false)
    {
        var role = User.FindFirstValue(ClaimTypes.Role);
        var query = _db.OPAppointments
            .Include(o => o.Patient)
            .Include(o => o.Doctor).ThenInclude(d => d.User)
            .AsQueryable();

        if (role == "Doctor")
        {
            var myDocId = int.Parse(User.FindFirstValue("DoctorId")!);
            query = query.Where(o => o.DoctorId == myDocId);
        }
        else if (doctorId.HasValue)
        {
            query = query.Where(o => o.DoctorId == doctorId.Value);
        }

        if (!allDates)
        {
            var d = (date ?? DateTime.Now).Date;
            query = query.Where(o => o.AppointmentDate >= d && o.AppointmentDate < d.AddDays(1));
        }

        var list = await query
            .OrderByDescending(o => o.CreatedAt)
            .Select(o => new
            {
                o.Id,
                o.TokenNumber,
                o.DailyTokenSeq,
                o.BillNumber,
                o.PaymentMode,
                o.PatientStatus,
                o.AppointmentDate,
                o.CreatedAt,
                o.Symptoms,
                o.Diagnosis,
                o.PrescriptionNotes,
                o.Status,
                ConsultationFee = DefaultConsultingFee,
                PatientId = o.Patient.Id,
                PatientCode = o.Patient.PatientCode,
                MrdNumber = !string.IsNullOrEmpty(o.Patient.PatientCode) ? o.Patient.PatientCode : o.Patient.MrdNumber,
                PatientName = o.Patient.FullName,
                PatientAge = o.Patient.Age,
                PatientGender = o.Patient.Gender,
                PatientPhone = o.Patient.Phone,
                PatientAddress = o.Patient.Address,
                DoctorId = o.Doctor.Id,
                DoctorCode = o.Doctor.Code,
                DoctorName = o.Doctor.User.FullName,
                DoctorQualification = o.Doctor.Qualification,
                o.Doctor.Specialization
            })
            .ToListAsync();

        return Ok(list);
    }

    [Authorize(Roles = "Admin,Manager,Doctor,Reception")]
    [HttpGet("next-token")]
    public async Task<IActionResult> GetNextToken([FromQuery] int doctorId, [FromQuery] DateTime? date)
    {
        if (doctorId <= 0) return BadRequest(new { message = "doctorId is required." });
        var apptDate = (date ?? DateTime.Now).Date;
        var nextDay = apptDate.AddDays(1);

        var maxToken = await _db.OPAppointments
            .Where(o => o.DoctorId == doctorId && o.AppointmentDate >= apptDate && o.AppointmentDate < nextDay)
            .MaxAsync(o => (int?)o.DailyTokenSeq) ?? 0;

        return Ok(new
        {
            doctorId,
            date = apptDate.ToString("yyyy-MM-dd"),
            nextTokenNumber = maxToken + 1
        });
    }

    [Authorize(Roles = "Admin,Manager,Reception")]
    [HttpPost("appointments")]
    [HttpPost("/api/op-appointments")]
    public async Task<IActionResult> CreateAppointment([FromBody] CreateOPAppointmentRequest req)
    {
        Patient? patient = null;
        string patientStatus;

        if (!string.IsNullOrWhiteSpace(req.PatientCode))
        {
            var code = req.PatientCode.Trim().ToUpper();
            patient = await _db.Patients.FirstOrDefaultAsync(p => p.PatientCode.ToUpper() == code);
        }
        else if (req.PatientId.HasValue)
        {
            patient = await _db.Patients.FindAsync(req.PatientId.Value);
        }

        if (patient != null)
        {
            patientStatus = "Old";
            if (req.NewPatient != null)
            {
                if (!string.IsNullOrWhiteSpace(req.NewPatient.FullName))
                    patient.FullName = req.NewPatient.FullName.Trim();
                if (req.NewPatient.Age > 0)
                    patient.Age = req.NewPatient.Age;
                if (!string.IsNullOrWhiteSpace(req.NewPatient.Gender))
                    patient.Gender = req.NewPatient.Gender;
                if (!string.IsNullOrWhiteSpace(req.NewPatient.Phone))
                    patient.Phone = req.NewPatient.Phone.Trim();
                if (!string.IsNullOrWhiteSpace(req.NewPatient.Address))
                    patient.Address = req.NewPatient.Address.Trim();
                await _db.SaveChangesAsync();
            }
        }
        else if (req.NewPatient != null)
        {
            var existingCodes = await _db.Patients
                .Where(p => p.PatientCode.StartsWith("ST"))
                .Select(p => p.PatientCode)
                .ToListAsync();

            var maxNum = 1000;
            foreach (var c in existingCodes)
            {
                if (c.Length > 2 && int.TryParse(c.Substring(2), out var n) && n > maxNum)
                    maxNum = n;
            }
            var nextCode = $"ST{maxNum + 1}";

            patient = new Patient
            {
                PatientCode = nextCode,
                MrdNumber = nextCode,
                FullName = req.NewPatient.FullName.Trim(),
                Age = req.NewPatient.Age,
                Gender = req.NewPatient.Gender,
                Phone = req.NewPatient.Phone.Trim(),
                Address = req.NewPatient.Address.Trim(),
                BloodGroup = req.NewPatient.BloodGroup ?? ""
            };
            _db.Patients.Add(patient);
            await _db.SaveChangesAsync();
            patientStatus = "New";
        }
        else
        {
            return BadRequest(new { message = "Patient details are required." });
        }

        var doctor = await _db.Doctors.Include(d => d.User).FirstOrDefaultAsync(d => d.Id == req.DoctorId);
        if (doctor == null) return BadRequest(new { message = "Doctor not found." });

        var apptDate = (req.AppointmentDate ?? DateTime.Now).Date;
        var nextDay = apptDate.AddDays(1);

        await using var tx = await _db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);

        var maxTokenForDocToday = await _db.OPAppointments
            .Where(o => o.DoctorId == doctor.Id && o.AppointmentDate >= apptDate && o.AppointmentDate < nextDay)
            .MaxAsync(o => (int?)o.DailyTokenSeq) ?? 0;

        var seq = maxTokenForDocToday + 1;
        var tokenNumber = $"{doctor.Code}-{seq:D3}";
        var paymentMode = string.IsNullOrWhiteSpace(req.PaymentMode) ? "Cash" : req.PaymentMode.Trim();

        var appt = new OPAppointment
        {
            PatientId = patient.Id,
            DoctorId = doctor.Id,
            TokenNumber = tokenNumber,
            DailyTokenSeq = seq,
            PaymentMode = paymentMode,
            PatientStatus = patientStatus,
            AppointmentDate = apptDate,
            Symptoms = req.Symptoms ?? "",
            Status = "Waiting",
            ConsultationFee = DefaultConsultingFee,
            CreatedAt = DateTime.Now
        };

        _db.OPAppointments.Add(appt);
        await _db.SaveChangesAsync();

        appt.BillNumber = $"CON/ {53400 + appt.Id}";
        await _db.SaveChangesAsync();

        _db.AccountsLedger.Add(new AccountsLedger
        {
            TransactionDate = DateTime.Now,
            Category = "OP Consultation",
            ReferenceId = appt.Id,
            Description = $"OP Fee - {patient.FullName} ({patient.PatientCode} / {appt.BillNumber} / {paymentMode})",
            Amount = DefaultConsultingFee,
            Type = "Income",
            RecordedBy = User.Identity?.Name ?? "System"
        });
        await _db.SaveChangesAsync();
        await tx.CommitAsync();

        return Ok(new
        {
            appt.Id,
            appt.TokenNumber,
            appt.DailyTokenSeq,
            appt.BillNumber,
            PatientCode = patient.PatientCode,
            MrdNumber = patient.PatientCode,
            appt.PaymentMode,
            appt.PatientStatus,
            appt.AppointmentDate,
            appt.CreatedAt,
            appt.Status,
            appt.ConsultationFee,
            PatientName = patient.FullName,
            PatientAge = patient.Age,
            PatientGender = patient.Gender,
            PatientPhone = patient.Phone,
            PatientAddress = patient.Address,
            DoctorName = doctor.User.FullName,
            DoctorQualification = doctor.Qualification
        });
    }

    [Authorize(Roles = "Admin,Doctor")]
    [HttpPut("appointments/{id}/consultation")]
    [HttpPut("/api/op/{id}/consult")]
    public async Task<IActionResult> UpdateConsultation(int id, [FromBody] UpdateOPConsultationRequest req)
    {
        var appt = await _db.OPAppointments.FindAsync(id);
        if (appt == null) return NotFound();

        if (User.FindFirstValue(ClaimTypes.Role) == "Doctor")
        {
            var myDocId = int.Parse(User.FindFirstValue("DoctorId")!);
            if (appt.DoctorId != myDocId) return Forbid();
        }

        appt.Status = "Completed";
        appt.Diagnosis = req.Diagnosis ?? string.Empty;
        appt.PrescriptionNotes = req.PrescriptionNotes ?? string.Empty;

        if (req.RecommendIp)
        {
            var exists = await _db.PendingAdmissions.AnyAsync(p =>
                p.OPAppointmentId == appt.Id && p.Status == "Pending");
            if (!exists)
            {
                _db.PendingAdmissions.Add(new PendingAdmission
                {
                    PatientId = appt.PatientId,
                    DoctorId = appt.DoctorId,
                    OPAppointmentId = appt.Id,
                    Diagnosis = appt.Diagnosis,
                    PrescriptionNotes = appt.PrescriptionNotes,
                    Status = "Pending",
                    RecommendedAt = DateTime.UtcNow
                });
            }
        }

        await _db.SaveChangesAsync();

        return Ok(appt);
    }
}
