using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HMS.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddOPReceiptFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "MrdNumber",
                table: "Patients",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "BillNumber",
                table: "OPAppointments",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<int>(
                name: "DailyTokenSeq",
                table: "OPAppointments",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "PatientStatus",
                table: "OPAppointments",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "PaymentMode",
                table: "OPAppointments",
                type: "text",
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "MrdNumber",
                table: "Patients");

            migrationBuilder.DropColumn(
                name: "BillNumber",
                table: "OPAppointments");

            migrationBuilder.DropColumn(
                name: "DailyTokenSeq",
                table: "OPAppointments");

            migrationBuilder.DropColumn(
                name: "PatientStatus",
                table: "OPAppointments");

            migrationBuilder.DropColumn(
                name: "PaymentMode",
                table: "OPAppointments");
        }
    }
}
