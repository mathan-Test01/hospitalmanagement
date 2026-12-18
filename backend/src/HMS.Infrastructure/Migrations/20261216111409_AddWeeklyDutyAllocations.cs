using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace HMS.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddWeeklyDutyAllocations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "DutyAllocations",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    WeekStartDate = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    WeekEndDate = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    StationType = table.Column<string>(type: "text", nullable: false),
                    StationKey = table.Column<string>(type: "text", nullable: false),
                    StationLabel = table.Column<string>(type: "text", nullable: false),
                    SlotNumber = table.Column<int>(type: "integer", nullable: false),
                    UserId = table.Column<int>(type: "integer", nullable: false),
                    ShiftType = table.Column<string>(type: "text", nullable: false),
                    IsRelief = table.Column<bool>(type: "boolean", nullable: false),
                    ReplacedStaffName = table.Column<string>(type: "text", nullable: true),
                    LeaveDate = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp without time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DutyAllocations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_DutyAllocations_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_DutyAllocations_UserId",
                table: "DutyAllocations",
                column: "UserId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "DutyAllocations");
        }
    }
}
