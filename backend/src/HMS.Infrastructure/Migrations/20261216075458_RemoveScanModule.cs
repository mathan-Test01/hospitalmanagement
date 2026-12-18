using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace HMS.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RemoveScanModule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ScanAppointments");

            migrationBuilder.DropTable(
                name: "ScanTypes");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ScanTypes",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Department = table.Column<string>(type: "text", nullable: false),
                    Description = table.Column<string>(type: "text", nullable: false),
                    Name = table.Column<string>(type: "text", nullable: false),
                    Price = table.Column<decimal>(type: "numeric", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ScanTypes", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ScanAppointments",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    BookedByNurseId = table.Column<int>(type: "integer", nullable: true),
                    OrderedByDoctorId = table.Column<int>(type: "integer", nullable: false),
                    PatientId = table.Column<int>(type: "integer", nullable: false),
                    ScanTypeId = table.Column<int>(type: "integer", nullable: false),
                    ChargeAmount = table.Column<decimal>(type: "numeric", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    IPAdmissionId = table.Column<int>(type: "integer", nullable: true),
                    Notes = table.Column<string>(type: "text", nullable: false),
                    OPAppointmentId = table.Column<int>(type: "integer", nullable: true),
                    ReportSummary = table.Column<string>(type: "text", nullable: false),
                    ScanCategory = table.Column<string>(type: "text", nullable: false),
                    ScheduledDateTime = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    Status = table.Column<string>(type: "text", nullable: false),
                    SuggestedDate = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    TimeSlot = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ScanAppointments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ScanAppointments_Doctors_OrderedByDoctorId",
                        column: x => x.OrderedByDoctorId,
                        principalTable: "Doctors",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ScanAppointments_Nurses_BookedByNurseId",
                        column: x => x.BookedByNurseId,
                        principalTable: "Nurses",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_ScanAppointments_Patients_PatientId",
                        column: x => x.PatientId,
                        principalTable: "Patients",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ScanAppointments_ScanTypes_ScanTypeId",
                        column: x => x.ScanTypeId,
                        principalTable: "ScanTypes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ScanAppointments_BookedByNurseId",
                table: "ScanAppointments",
                column: "BookedByNurseId");

            migrationBuilder.CreateIndex(
                name: "IX_ScanAppointments_OrderedByDoctorId",
                table: "ScanAppointments",
                column: "OrderedByDoctorId");

            migrationBuilder.CreateIndex(
                name: "IX_ScanAppointments_PatientId",
                table: "ScanAppointments",
                column: "PatientId");

            migrationBuilder.CreateIndex(
                name: "IX_ScanAppointments_ScanTypeId",
                table: "ScanAppointments",
                column: "ScanTypeId");
        }
    }
}
