namespace HMS.Application.DTOs;

public record LoginRequest(string Username, string Password);

public record LoginResponse(
    string Token,
    int UserId,
    string FullName,
    string Username,
    string Email,
    string Role,
    int? DoctorId,
    string? DoctorCode,
    int? NurseId,
    string? AssignedFloor
);

public record CreateUserRequest(
    string FullName,
    string Email,
    string Username,
    string Password,
    string Phone,
    string RoleName,
    string? Specialization,
    string? Qualification,
    string? AssignedFloor,
    string? LicenseNumber
);

public record UpdateUserRequest(
    string FullName,
    string Email,
    string Phone,
    string? RoleName,
    string? Specialization,
    string? Qualification,
    string? AssignedFloor,
    string? LicenseNumber
);

public record ResetPasswordRequest(string NewPassword);

public record UserDto(
    int Id,
    string StaffCode,
    string FullName,
    string Email,
    string Username,
    string Phone,
    string Role,
    bool IsActive,
    int? DoctorId,
    string? DoctorCode,
    string? Specialization,
    int? NurseId,
    string? AssignedFloor
);
