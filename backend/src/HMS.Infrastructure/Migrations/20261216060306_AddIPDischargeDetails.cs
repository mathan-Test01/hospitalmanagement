using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HMS.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddIPDischargeDetails : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "DoctorVisitsCount",
                table: "IPAdmissions",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<bool>(
                name: "IsPaymentConfirmed",
                table: "IPAdmissions",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "MedicinesGiven",
                table: "IPAdmissions",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "PaymentMode",
                table: "IPAdmissions",
                type: "text",
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DoctorVisitsCount",
                table: "IPAdmissions");

            migrationBuilder.DropColumn(
                name: "IsPaymentConfirmed",
                table: "IPAdmissions");

            migrationBuilder.DropColumn(
                name: "MedicinesGiven",
                table: "IPAdmissions");

            migrationBuilder.DropColumn(
                name: "PaymentMode",
                table: "IPAdmissions");
        }
    }
}
