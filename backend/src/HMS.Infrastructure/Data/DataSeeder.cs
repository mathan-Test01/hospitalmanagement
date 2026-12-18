using Microsoft.EntityFrameworkCore;
using HMS.Domain.Entities;

namespace HMS.Infrastructure.Data;

public static class DataSeeder
{
    public static async Task SeedAsync(AppDbContext db)
    {
        // 0. Migrate legacy "FloorNurse" -> "Nurse" and "Medical" -> "Pharmacy"
        var legacyNurseRole = await db.Roles.FirstOrDefaultAsync(r => r.Name == "FloorNurse");
        if (legacyNurseRole != null)
        {
            legacyNurseRole.Name = "Nurse";
            legacyNurseRole.Description = "Hospital nursing staff";
            await db.SaveChangesAsync();
        }

        var legacyMedicalRole = await db.Roles.FirstOrDefaultAsync(r => r.Name == "Medical");
        if (legacyMedicalRole != null && !await db.Roles.AnyAsync(r => r.Name == "Pharmacy"))
        {
            legacyMedicalRole.Name = "Pharmacy";
            legacyMedicalRole.Description = "Pharmacy medicine billing and stock";
            await db.SaveChangesAsync();
        }

        // 1. Ensure all 8 Roles exist
        var roleDefs = new (string Name, string Desc)[]
        {
            ("Admin", "Full hospital system administrator"),
            ("Manager", "Operations, Staff, Accounts, Salaries, Maintenance & Duty Roster"),
            ("Doctor", "OP patient queue, consultation & IP ward care"),
            ("Nurse", "IP ward care and duty roster"),
            ("Reception", "OP tokens, IP admit/discharge, lab billing & cash counter"),
            ("CashCounter", "Cash counter payment collection, lab billing & receipts"),
            ("Pharmacy", "Medicine billing, recent bills & stock inventory"),
            ("Accountant", "Staff salaries, maintenance, expenses & hospital accounts")
        };

        foreach (var (name, desc) in roleDefs)
        {
            if (!await db.Roles.AnyAsync(r => r.Name == name))
            {
                db.Roles.Add(new Role { Name = name, Description = desc });
            }
        }
        await db.SaveChangesAsync();

        var adminRole = await db.Roles.FirstAsync(r => r.Name == "Admin");
        var nurseRole = await db.Roles.FirstAsync(r => r.Name == "Nurse");

        // 2. Ensure default Admin user exists (StaffCode STF100 so 9 nurses get STF101..STF109)
        var existingAdmin = await db.Users.FirstOrDefaultAsync(u => u.Username == "Admin");
        if (existingAdmin == null)
        {
            db.Users.Add(new User
            {
                StaffCode = "STF100",
                FullName = "Admin",
                Email = "admin@HMS.org",
                Username = "Admin",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("admin@123"),
                Phone = "+1-555-0100",
                RoleId = adminRole.Id,
                IsActive = true
            });
            await db.SaveChangesAsync();
        }
        else if (existingAdmin.StaffCode == "STF101")
        {
            existingAdmin.StaffCode = "STF100";
            await db.SaveChangesAsync();
        }

        var doctorRole = await db.Roles.FirstAsync(r => r.Name == "Doctor");

        // 3. Seed 1 Doctor (mathan) + 6 Nurses (devi, suruthi, priya, kavya, anitha, divya) idempotently
        var targetCodes = new[] { "STF101", "STF102", "STF103", "STF104", "STF105", "STF106", "STF107" };
        var targetUsernames = new[] { "mathan", "devi", "suruthi", "priya", "kavya", "anitha", "divya" };
        var conflictingUsers = await db.Users
            .Where(u => targetCodes.Contains(u.StaffCode) && !targetUsernames.Contains(u.Username.ToLower()))
            .ToListAsync();
        if (conflictingUsers.Count > 0)
        {
            var seq = 200;
            foreach (var cu in conflictingUsers)
            {
                cu.StaffCode = $"STF{seq++}";
            }
            await db.SaveChangesAsync();
        }

        // 3a. Doctor: mathan / mathan@123 (STF101)
        var mathanUser = await db.Users.FirstOrDefaultAsync(u => u.Username.ToLower() == "mathan");
        if (mathanUser == null)
        {
            mathanUser = new User
            {
                StaffCode = "STF101",
                FullName = "Dr. Mathan",
                Email = "mathan@HMS.org",
                Username = "mathan",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("mathan@123"),
                Phone = "",
                RoleId = doctorRole.Id,
                IsActive = true
            };
            db.Users.Add(mathanUser);
        }
        else
        {
            mathanUser.StaffCode = "STF101";
            mathanUser.FullName = string.IsNullOrWhiteSpace(mathanUser.FullName) ? "Dr. Mathan" : mathanUser.FullName;
            mathanUser.RoleId = doctorRole.Id;
            mathanUser.PasswordHash = BCrypt.Net.BCrypt.HashPassword("mathan@123");
            mathanUser.IsActive = true;
        }
        await db.SaveChangesAsync();

        var mathanDoc = await db.Doctors.FirstOrDefaultAsync(d => d.UserId == mathanUser.Id);
        if (mathanDoc == null)
        {
            var docCount = await db.Doctors.CountAsync() + 1;
            db.Doctors.Add(new Doctor
            {
                UserId = mathanUser.Id,
                Code = $"DOC{docCount}",
                Specialization = "General Medicine",
                Qualification = "MBBS, MD"
            });
            await db.SaveChangesAsync();
        }

        // 3b. Nurses: devi, suruthi, priya, kavya, anitha, divya (STF102..STF107)
        var seededNurses = new (string FullName, string Username, string StaffCode)[]
        {
            ("Devi", "devi", "STF102"),
            ("Suruthi", "suruthi", "STF103"),
            ("Priya", "priya", "STF104"),
            ("Kavya", "kavya", "STF105"),
            ("Anitha", "anitha", "STF106"),
            ("Divya", "divya", "STF107")
        };

        foreach (var (fullName, username, staffCode) in seededNurses)
        {
            var nUser = await db.Users.FirstOrDefaultAsync(u => u.Username.ToLower() == username.ToLower());
            if (nUser == null)
            {
                nUser = new User
                {
                    StaffCode = staffCode,
                    FullName = fullName,
                    Email = $"{username}@HMS.org",
                    Username = username,
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword($"{username}@123"),
                    Phone = "",
                    RoleId = nurseRole.Id,
                    IsActive = true
                };
                db.Users.Add(nUser);
            }
            else
            {
                nUser.StaffCode = staffCode;
                nUser.FullName = fullName;
                nUser.RoleId = nurseRole.Id;
                nUser.PasswordHash = BCrypt.Net.BCrypt.HashPassword($"{username}@123");
                nUser.IsActive = true;
            }
            await db.SaveChangesAsync();

            if (!await db.Nurses.AnyAsync(n => n.UserId == nUser.Id))
            {
                db.Nurses.Add(new Nurse
                {
                    UserId = nUser.Id,
                    AssignedFloor = "All Wards",
                    LicenseNumber = $"RN-{staffCode}"
                });
                await db.SaveChangesAsync();
            }
        }

        // 4. Seed 15 Floor-Based Rooms (1st Floor: 101-105, 2nd Floor: 201-205, 3rd Floor: 301-305)
        var defaultRooms = new List<Room>
        {
            new() { FloorNumber = "1st Floor", RoomNumber = "101", WardType = "Room", BedStatus = "Available", DailyCharge = 1500m },
            new() { FloorNumber = "1st Floor", RoomNumber = "102", WardType = "Room", BedStatus = "Available", DailyCharge = 1500m },
            new() { FloorNumber = "1st Floor", RoomNumber = "103", WardType = "Room", BedStatus = "Available", DailyCharge = 1500m },
            new() { FloorNumber = "1st Floor", RoomNumber = "104", WardType = "Room", BedStatus = "Available", DailyCharge = 1500m },
            new() { FloorNumber = "1st Floor", RoomNumber = "105", WardType = "Room", BedStatus = "Available", DailyCharge = 1500m },
            new() { FloorNumber = "2nd Floor", RoomNumber = "201", WardType = "Room", BedStatus = "Available", DailyCharge = 2500m },
            new() { FloorNumber = "2nd Floor", RoomNumber = "202", WardType = "Room", BedStatus = "Available", DailyCharge = 2500m },
            new() { FloorNumber = "2nd Floor", RoomNumber = "203", WardType = "Room", BedStatus = "Available", DailyCharge = 2500m },
            new() { FloorNumber = "2nd Floor", RoomNumber = "204", WardType = "Room", BedStatus = "Available", DailyCharge = 2500m },
            new() { FloorNumber = "2nd Floor", RoomNumber = "205", WardType = "Room", BedStatus = "Available", DailyCharge = 2500m },
            new() { FloorNumber = "3rd Floor", RoomNumber = "301", WardType = "Room", BedStatus = "Available", DailyCharge = 3500m },
            new() { FloorNumber = "3rd Floor", RoomNumber = "302", WardType = "Room", BedStatus = "Available", DailyCharge = 3500m },
            new() { FloorNumber = "3rd Floor", RoomNumber = "303", WardType = "Room", BedStatus = "Available", DailyCharge = 3500m },
            new() { FloorNumber = "3rd Floor", RoomNumber = "304", WardType = "Room", BedStatus = "Available", DailyCharge = 3500m },
            new() { FloorNumber = "3rd Floor", RoomNumber = "305", WardType = "Room", BedStatus = "Available", DailyCharge = 3500m }
        };

        foreach (var room in defaultRooms)
        {
            if (!await db.Rooms.AnyAsync(r => r.RoomNumber == room.RoomNumber))
            {
                db.Rooms.Add(room);
            }
        }
        await db.SaveChangesAsync();

        // 5. Seed the 20 essential Medicines (idempotent check by Name)
        var expiry = new DateTime(2028, 12, 31);
        var essentialMeds = new (string Name, string BatchNo, string Category, decimal Price)[]
        {
            ("Paracetamol 500 mg", "B101", "Tablet - Fever, pain", 2.00m),
            ("Dolo 650", "B102", "Tablet - Fever, body pain", 3.00m),
            ("Cetirizine 10 mg", "B103", "Tablet - Allergy, sneezing", 2.50m),
            ("Levocetirizine 5 mg", "B104", "Tablet - Allergy", 4.00m),
            ("Pantoprazole 40 mg", "B105", "Tablet - Acidity", 6.00m),
            ("Omeprazole 20 mg", "B106", "Capsule - Gastric", 4.50m),
            ("Digene", "B107", "Tablet - Acidity, indigestion", 2.00m),
            ("ORS", "B108", "Surgical / Other - Dehydration", 20.00m),
            ("Ondansetron 4 mg", "B109", "Tablet - Nausea, vomiting", 5.00m),
            ("Domperidone 10 mg", "B110", "Tablet - Nausea", 3.50m),
            ("Azithromycin 500 mg", "B111", "Antibiotic - Bacterial infection", 24.00m),
            ("Amoxicillin 500 mg", "B112", "Antibiotic - Bacterial infection", 9.00m),
            ("Ibuprofen 400 mg", "B113", "Tablet - Pain, inflammation", 3.00m),
            ("Diclofenac 50 mg", "B114", "Tablet - Pain, inflammation", 3.50m),
            ("Montelukast 10 mg", "B115", "Tablet - Allergy, asthma", 11.00m),
            ("Ambroxol", "B116", "Syrup - Cough with mucus", 65.00m),
            ("Dextromethorphan", "B117", "Syrup - Dry cough", 75.00m),
            ("Salbutamol", "B118", "Tablet - Wheezing", 2.00m),
            ("Clotrimazole cream", "B119", "Ointment - Fungal infection", 45.00m),
            ("Betadine", "B120", "Ointment - Antiseptic / wound care", 55.00m)
        };

        foreach (var (name, batch, category, price) in essentialMeds)
        {
            if (!await db.Medicines.AnyAsync(m => m.Name == name))
            {
                db.Medicines.Add(new Medicine
                {
                    Name = name,
                    BatchNo = batch,
                    Category = category,
                    ExpiryDate = expiry,
                    UnitPrice = price,
                    StockQuantity = 100,
                    LowStockThreshold = 15
                });
            }
        }
        await db.SaveChangesAsync();

        // 6. One-time cleanup: ensure no patient has multiple simultaneous active IPAdmissions
        var activeAdmissions = await db.IPAdmissions
            .Include(a => a.Room)
            .Where(a => a.Status == "Admitted")
            .OrderByDescending(a => a.AdmissionDate)
            .ThenByDescending(a => a.Id)
            .ToListAsync();

        var seenPatients = new HashSet<int>();
        foreach (var adm in activeAdmissions)
        {
            if (seenPatients.Add(adm.PatientId)) continue;
            adm.Status = "Discharged";
            adm.DischargeDate = DateTime.UtcNow;
            if (adm.Room != null && adm.Room.BedStatus == "Occupied")
            {
                var stillOccupied = activeAdmissions.Any(other =>
                    other.Id != adm.Id && other.Status == "Admitted" && other.RoomId == adm.RoomId);
                if (!stillOccupied)
                    adm.Room.BedStatus = "Available";
            }
        }

        // Sync any PendingAdmissions whose patient is already actively admitted
        var activePatientIds = seenPatients;
        var stalePendings = await db.PendingAdmissions
            .Where(p => p.Status == "Pending" && activePatientIds.Contains(p.PatientId))
            .ToListAsync();
        foreach (var sp in stalePendings)
        {
            sp.Status = "Admitted";
            sp.AdmittedAt = DateTime.UtcNow;
        }

        await db.SaveChangesAsync();

        // 7. Seed shared station/desk login accounts (preserving existing staff accounts)
        var allRolesMap = await db.Roles.ToDictionaryAsync(r => r.Name, r => r.Id);
        var existingUsers = await db.Users.Include(u => u.NurseProfile).ToListAsync();
        var nextStfNum = 100;
        foreach (var eu in existingUsers)
        {
            if (!string.IsNullOrWhiteSpace(eu.StaffCode) && eu.StaffCode.StartsWith("STF", StringComparison.OrdinalIgnoreCase) &&
                int.TryParse(eu.StaffCode.Substring(3), out var parsed) && parsed >= nextStfNum)
            {
                nextStfNum = parsed;
            }
        }

        var sharedDesks = new (string Username, string Password, string RoleName, string FullName, string? Floor)[]
        {
            ("manager", "manager@123", "Manager", "Operations Manager Desk", null),
            ("reception", "reception@123", "Reception", "Reception Desk", null),
            ("pharmacy", "pharmacy@123", "Pharmacy", "Pharmacy Desk", null),
            ("casher", "casher@123", "CashCounter", "Cash Counter Desk", null),
            ("accountant", "accountant@123", "Accountant", "Accounts Desk", null),
            ("floor1", "floor@123", "Nurse", "1st Floor Nurse Desk", "1st Floor"),
            ("floor2", "floor@123", "Nurse", "2nd Floor Nurse Desk", "2nd Floor"),
            ("floor3", "floor@123", "Nurse", "3rd Floor Nurse Desk", "3rd Floor"),
        };

        foreach (var (uname, pwd, roleName, fullName, floorName) in sharedDesks)
        {
            if (!allRolesMap.TryGetValue(roleName, out var roleId)) continue;
            var deskUser = existingUsers.FirstOrDefault(u => u.Username.Equals(uname, StringComparison.OrdinalIgnoreCase));
            if (deskUser == null)
            {
                nextStfNum++;
                deskUser = new User
                {
                    StaffCode = $"STF{nextStfNum}",
                    FullName = fullName,
                    Email = $"{uname}@hms.local",
                    Username = uname,
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword(pwd),
                    Phone = "",
                    RoleId = roleId,
                    IsActive = true
                };
                db.Users.Add(deskUser);
                await db.SaveChangesAsync();
                existingUsers.Add(deskUser);
            }

            if (floorName != null)
            {
                var nurseProf = await db.Nurses.FirstOrDefaultAsync(n => n.UserId == deskUser.Id);
                if (nurseProf == null)
                {
                    db.Nurses.Add(new Nurse
                    {
                        UserId = deskUser.Id,
                        AssignedFloor = floorName,
                        LicenseNumber = $"DESK-{uname.ToUpper()}"
                    });
                    await db.SaveChangesAsync();
                }
                else if (nurseProf.AssignedFloor != floorName)
                {
                    nurseProf.AssignedFloor = floorName;
                    await db.SaveChangesAsync();
                }
            }
        }
    }
}
