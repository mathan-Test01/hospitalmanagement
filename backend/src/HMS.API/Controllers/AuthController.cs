using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using HMS.Application.DTOs;
using HMS.Domain.Entities;
using HMS.Infrastructure.Data;

namespace HMS.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _config;

    public AuthController(AppDbContext db, IConfiguration config)
    {
        _db = db;
        _config = config;
    }

    [HttpPost("login")]
    public async Task<ActionResult<LoginResponse>> Login([FromBody] LoginRequest request)
    {
        var uname = request.Username.Trim().ToLower();
        var user = await _db.Users
            .Include(u => u.Role)
            .Include(u => u.DoctorProfile)
            .Include(u => u.NurseProfile)
            .FirstOrDefaultAsync(u => u.Username.ToLower() == uname || u.Email.ToLower() == uname);

        if (user == null || !user.IsActive || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
            return Unauthorized(new { message = "Invalid username or password." });

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.Username),
            new("FullName", user.FullName),
            new(ClaimTypes.Role, user.Role.Name)
        };

        if (user.DoctorProfile != null)
            claims.Add(new Claim("DoctorId", user.DoctorProfile.Id.ToString()));

        if (user.NurseProfile != null)
        {
            claims.Add(new Claim("NurseId", user.NurseProfile.Id.ToString()));
            claims.Add(new Claim("AssignedFloor", user.NurseProfile.AssignedFloor));
        }

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_config["Jwt:Key"]!));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var expiryHours = int.TryParse(_config["Jwt:ExpiryHours"], out var h) ? h : 24;

        var token = new JwtSecurityToken(
            issuer: _config["Jwt:Issuer"],
            audience: _config["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddHours(expiryHours),
            signingCredentials: creds
        );

        return Ok(new LoginResponse(
            Token: new JwtSecurityTokenHandler().WriteToken(token),
            UserId: user.Id,
            FullName: user.FullName,
            Username: user.Username,
            Email: user.Email,
            Role: user.Role.Name,
            DoctorId: user.DoctorProfile?.Id,
            DoctorCode: user.DoctorProfile?.Code,
            NurseId: user.NurseProfile?.Id,
            AssignedFloor: user.NurseProfile?.AssignedFloor
        ));
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<UserDto>> Me()
    {
        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var u = await _db.Users
            .Include(x => x.Role)
            .Include(x => x.DoctorProfile)
            .Include(x => x.NurseProfile)
            .FirstOrDefaultAsync(x => x.Id == userId);

        if (u == null) return NotFound();

        return Ok(new UserDto(
            u.Id, u.StaffCode, u.FullName, u.Email, u.Username, u.Phone, u.Role.Name, u.IsActive,
            u.DoctorProfile?.Id, u.DoctorProfile?.Code, u.DoctorProfile?.Specialization,
            u.NurseProfile?.Id, u.NurseProfile?.AssignedFloor
        ));
    }

    [Authorize(Roles = "Admin,Manager,Accountant")]
    [HttpGet("users")]
    [HttpGet("/api/users")]
    public async Task<ActionResult<IEnumerable<UserDto>>> GetUsers()
    {
        var users = await _db.Users
            .Include(u => u.Role)
            .Include(u => u.DoctorProfile)
            .Include(u => u.NurseProfile)
            .OrderBy(u => u.Id)
            .Select(u => new UserDto(
                u.Id, u.StaffCode, u.FullName, u.Email, u.Username, u.Phone, u.Role.Name, u.IsActive,
                u.DoctorProfile != null ? u.DoctorProfile.Id : null,
                u.DoctorProfile != null ? u.DoctorProfile.Code : null,
                u.DoctorProfile != null ? u.DoctorProfile.Specialization : null,
                u.NurseProfile != null ? u.NurseProfile.Id : null,
                u.NurseProfile != null ? u.NurseProfile.AssignedFloor : null
            ))
            .ToListAsync();

        return Ok(users);
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPost("users")]
    [HttpPost("/api/users")]
    public async Task<ActionResult<UserDto>> CreateUser([FromBody] CreateUserRequest req)
    {
        var callerRole = User.FindFirstValue(ClaimTypes.Role);
        var targetRoleName = req.RoleName?.Trim() ?? "";
        if (targetRoleName.Equals("Medical", StringComparison.OrdinalIgnoreCase))
            targetRoleName = "Pharmacy";

        // Strict RBAC: Manager CANNOT create Admin or Manager accounts
        if (callerRole == "Manager" && (targetRoleName.Equals("Admin", StringComparison.OrdinalIgnoreCase) ||
                                        targetRoleName.Equals("Manager", StringComparison.OrdinalIgnoreCase)))
        {
            return StatusCode(403, new { message = "Managers are not permitted to create Admin or Manager accounts." });
        }

        if (string.IsNullOrWhiteSpace(req.Username) || string.IsNullOrWhiteSpace(req.Password))
            return BadRequest(new { message = "Username and Password are required." });

        var uname = req.Username.Trim();
        var email = string.IsNullOrWhiteSpace(req.Email) ? $"{uname}@HMS.org" : req.Email.Trim();

        if (await _db.Users.AnyAsync(u => u.Username.ToLower() == uname.ToLower()))
            return BadRequest(new { message = "Username already exists" });

        if (await _db.Users.AnyAsync(u => u.Email.ToLower() == email.ToLower()))
            return BadRequest(new { message = "Email already exists." });

        var role = await _db.Roles.FirstOrDefaultAsync(r => r.Name == targetRoleName);
        if (role == null)
            return BadRequest(new { message = "Invalid role specified." });

        // Generate next sequential StaffCode (STF101, STF102...)
        var existingCodes = await _db.Users
            .Where(u => u.StaffCode.StartsWith("STF"))
            .Select(u => u.StaffCode)
            .ToListAsync();

        var maxNum = 100;
        foreach (var c in existingCodes)
        {
            if (c.Length > 3 && int.TryParse(c.Substring(3), out var n) && n > maxNum)
                maxNum = n;
        }
        var nextStaffCode = $"STF{maxNum + 1}";

        var user = new User
        {
            StaffCode = nextStaffCode,
            FullName = req.FullName.Trim(),
            Email = email,
            Username = uname,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            Phone = req.Phone?.Trim() ?? "",
            RoleId = role.Id,
            IsActive = true
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        Doctor? doctor = null;
        Nurse? nurse = null;

        if (targetRoleName == "Doctor")
        {
            var count = await _db.Doctors.CountAsync() + 1;
            doctor = new Doctor
            {
                UserId = user.Id,
                Code = $"DOC{count}",
                Specialization = string.IsNullOrWhiteSpace(req.Specialization) ? "General Medicine" : req.Specialization,
                Qualification = string.IsNullOrWhiteSpace(req.Qualification) ? "MBBS, MD" : req.Qualification
            };
            _db.Doctors.Add(doctor);
            await _db.SaveChangesAsync();
        }
        else if (targetRoleName == "Nurse")
        {
            nurse = new Nurse
            {
                UserId = user.Id,
                AssignedFloor = string.IsNullOrWhiteSpace(req.AssignedFloor) ? "All Wards" : req.AssignedFloor,
                LicenseNumber = string.IsNullOrWhiteSpace(req.LicenseNumber) ? $"RN-{user.StaffCode}" : req.LicenseNumber
            };
            _db.Nurses.Add(nurse);
            await _db.SaveChangesAsync();
        }

        return Ok(new UserDto(
            user.Id, user.StaffCode, user.FullName, user.Email, user.Username, user.Phone, role.Name, user.IsActive,
            doctor?.Id, doctor?.Code, doctor?.Specialization,
            nurse?.Id, nurse?.AssignedFloor
        ));
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPut("users/{id}")]
    [HttpPut("/api/users/{id}")]
    public async Task<ActionResult<UserDto>> UpdateUser(int id, [FromBody] UpdateUserRequest req)
    {
        var user = await _db.Users
            .Include(u => u.Role)
            .Include(u => u.DoctorProfile)
            .Include(u => u.NurseProfile)
            .FirstOrDefaultAsync(u => u.Id == id);

        if (user == null) return NotFound();

        var callerRole = User.FindFirstValue(ClaimTypes.Role);
        if (callerRole == "Manager" && (user.Role.Name == "Admin" || user.Role.Name == "Manager"))
            return StatusCode(403, new { message = "Managers cannot modify Admin or Manager accounts." });

        if (!string.IsNullOrWhiteSpace(req.RoleName))
        {
            var nextRoleName = req.RoleName.Trim();
            if (nextRoleName.Equals("Medical", StringComparison.OrdinalIgnoreCase))
                nextRoleName = "Pharmacy";
            if (callerRole == "Manager" && (nextRoleName.Equals("Admin", StringComparison.OrdinalIgnoreCase) ||
                                            nextRoleName.Equals("Manager", StringComparison.OrdinalIgnoreCase)))
                return StatusCode(403, new { message = "Managers cannot assign Admin or Manager roles." });

            var newRole = await _db.Roles.FirstOrDefaultAsync(r => r.Name == nextRoleName);
            if (newRole == null)
                return BadRequest(new { message = "Invalid role specified." });

            user.RoleId = newRole.Id;
            user.Role = newRole;
        }

        user.FullName = req.FullName;
        user.Email = req.Email;
        user.Phone = req.Phone;

        if (user.Role.Name == "Doctor" && user.DoctorProfile == null)
        {
            var count = await _db.Doctors.CountAsync() + 1;
            var doc = new Doctor
            {
                UserId = user.Id,
                Code = $"DOC{count}",
                Specialization = string.IsNullOrWhiteSpace(req.Specialization) ? "General Medicine" : req.Specialization,
                Qualification = string.IsNullOrWhiteSpace(req.Qualification) ? "MBBS, MD" : req.Qualification
            };
            _db.Doctors.Add(doc);
            user.DoctorProfile = doc;
        }
        else if (user.DoctorProfile != null)
        {
            if (!string.IsNullOrWhiteSpace(req.Specialization))
                user.DoctorProfile.Specialization = req.Specialization;
            if (!string.IsNullOrWhiteSpace(req.Qualification))
                user.DoctorProfile.Qualification = req.Qualification;
        }

        if (user.Role.Name == "Nurse" && user.NurseProfile == null)
        {
            var nProfile = new Nurse
            {
                UserId = user.Id,
                AssignedFloor = string.IsNullOrWhiteSpace(req.AssignedFloor) ? "All Wards" : req.AssignedFloor,
                LicenseNumber = string.IsNullOrWhiteSpace(req.LicenseNumber) ? $"RN-{user.StaffCode}" : req.LicenseNumber
            };
            _db.Nurses.Add(nProfile);
            user.NurseProfile = nProfile;
        }
        else if (user.NurseProfile != null)
        {
            if (!string.IsNullOrWhiteSpace(req.AssignedFloor))
                user.NurseProfile.AssignedFloor = req.AssignedFloor;
            if (!string.IsNullOrWhiteSpace(req.LicenseNumber))
                user.NurseProfile.LicenseNumber = req.LicenseNumber;
        }

        await _db.SaveChangesAsync();

        return Ok(new UserDto(
            user.Id, user.StaffCode, user.FullName, user.Email, user.Username, user.Phone, user.Role.Name, user.IsActive,
            user.DoctorProfile?.Id, user.DoctorProfile?.Code, user.DoctorProfile?.Specialization,
            user.NurseProfile?.Id, user.NurseProfile?.AssignedFloor
        ));
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPatch("users/{id}/reset-password")]
    [HttpPatch("/api/users/{id}/reset-password")]
    public async Task<IActionResult> ResetPassword(int id, [FromBody] ResetPasswordRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.NewPassword))
            return BadRequest(new { message = "New password is required." });

        var user = await _db.Users.Include(u => u.Role).FirstOrDefaultAsync(u => u.Id == id);
        if (user == null) return NotFound();

        var callerRole = User.FindFirstValue(ClaimTypes.Role);
        if (callerRole == "Manager" && (user.Role.Name == "Admin" || user.Role.Name == "Manager"))
            return StatusCode(403, new { message = "Managers cannot reset Admin or Manager passwords." });

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.NewPassword);
        await _db.SaveChangesAsync();

        return Ok(new { user.Id, user.StaffCode, message = "Password updated successfully." });
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPatch("users/{id}/toggle")]
    [HttpPatch("/api/users/{id}/toggle")]
    public async Task<IActionResult> ToggleUserStatus(int id)
    {
        var user = await _db.Users.Include(u => u.Role).FirstOrDefaultAsync(u => u.Id == id);
        if (user == null) return NotFound();

        var callerRole = User.FindFirstValue(ClaimTypes.Role);
        if (callerRole == "Manager" && (user.Role.Name == "Admin" || user.Role.Name == "Manager"))
            return StatusCode(403, new { message = "Managers cannot deactivate Admin or Manager accounts." });

        user.IsActive = !user.IsActive;
        await _db.SaveChangesAsync();
        return Ok(new { user.Id, user.IsActive });
    }
}
