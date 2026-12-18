using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace HMS.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddPendingAdmissionsAndNursingLogs : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "PrescriptionNotes",
                table: "IPAdmissions",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "IPNursingLogs",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    IPAdmissionId = table.Column<int>(type: "integer", nullable: false),
                    NurseName = table.Column<string>(type: "text", nullable: false),
                    Vitals = table.Column<string>(type: "text", nullable: false),
                    MedicineGivenNote = table.Column<string>(type: "text", nullable: false),
                    Notes = table.Column<string>(type: "text", nullable: false),
                    LoggedAt = table.Column<DateTime>(type: "timestamp without time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_IPNursingLogs", x => x.Id);
                    table.ForeignKey(
                        name: "FK_IPNursingLogs_IPAdmissions_IPAdmissionId",
                        column: x => x.IPAdmissionId,
                        principalTable: "IPAdmissions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "PendingAdmissions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    PatientId = table.Column<int>(type: "integer", nullable: false),
                    DoctorId = table.Column<int>(type: "integer", nullable: false),
                    OPAppointmentId = table.Column<int>(type: "integer", nullable: true),
                    Diagnosis = table.Column<string>(type: "text", nullable: false),
                    PrescriptionNotes = table.Column<string>(type: "text", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false),
                    RecommendedAt = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    AdmittedAt = table.Column<DateTime>(type: "timestamp without time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PendingAdmissions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PendingAdmissions_Doctors_DoctorId",
                        column: x => x.DoctorId,
                        principalTable: "Doctors",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_PendingAdmissions_Patients_PatientId",
                        column: x => x.PatientId,
                        principalTable: "Patients",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_IPNursingLogs_IPAdmissionId",
                table: "IPNursingLogs",
                column: "IPAdmissionId");

            migrationBuilder.CreateIndex(
                name: "IX_PendingAdmissions_DoctorId",
                table: "PendingAdmissions",
                column: "DoctorId");

            migrationBuilder.CreateIndex(
                name: "IX_PendingAdmissions_PatientId",
                table: "PendingAdmissions",
                column: "PatientId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "IPNursingLogs");

            migrationBuilder.DropTable(
                name: "PendingAdmissions");

            migrationBuilder.DropColumn(
                name: "PrescriptionNotes",
                table: "IPAdmissions");
        }
    }
}
