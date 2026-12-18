using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace HMS.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddMedicalRoleAndSaleItems : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_PharmacySales_Medicines_MedicineId",
                table: "PharmacySales");

            migrationBuilder.DropForeignKey(
                name: "FK_PharmacySales_Patients_PatientId",
                table: "PharmacySales");

            migrationBuilder.AlterColumn<int>(
                name: "PatientId",
                table: "PharmacySales",
                type: "integer",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "integer");

            migrationBuilder.AlterColumn<int>(
                name: "MedicineId",
                table: "PharmacySales",
                type: "integer",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "integer");

            migrationBuilder.AddColumn<string>(
                name: "BillNumber",
                table: "PharmacySales",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "PatientCode",
                table: "PharmacySales",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PatientName",
                table: "PharmacySales",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "PatientPhone",
                table: "PharmacySales",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "PharmacySaleItems",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    PharmacySaleId = table.Column<int>(type: "integer", nullable: false),
                    MedicineId = table.Column<int>(type: "integer", nullable: false),
                    MedicineName = table.Column<string>(type: "text", nullable: false),
                    BatchNo = table.Column<string>(type: "text", nullable: false),
                    Quantity = table.Column<int>(type: "integer", nullable: false),
                    UnitPrice = table.Column<decimal>(type: "numeric", nullable: false),
                    LineTotal = table.Column<decimal>(type: "numeric", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PharmacySaleItems", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PharmacySaleItems_Medicines_MedicineId",
                        column: x => x.MedicineId,
                        principalTable: "Medicines",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PharmacySaleItems_PharmacySales_PharmacySaleId",
                        column: x => x.PharmacySaleId,
                        principalTable: "PharmacySales",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_PharmacySaleItems_MedicineId",
                table: "PharmacySaleItems",
                column: "MedicineId");

            migrationBuilder.CreateIndex(
                name: "IX_PharmacySaleItems_PharmacySaleId",
                table: "PharmacySaleItems",
                column: "PharmacySaleId");

            migrationBuilder.AddForeignKey(
                name: "FK_PharmacySales_Medicines_MedicineId",
                table: "PharmacySales",
                column: "MedicineId",
                principalTable: "Medicines",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_PharmacySales_Patients_PatientId",
                table: "PharmacySales",
                column: "PatientId",
                principalTable: "Patients",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_PharmacySales_Medicines_MedicineId",
                table: "PharmacySales");

            migrationBuilder.DropForeignKey(
                name: "FK_PharmacySales_Patients_PatientId",
                table: "PharmacySales");

            migrationBuilder.DropTable(
                name: "PharmacySaleItems");

            migrationBuilder.DropColumn(
                name: "BillNumber",
                table: "PharmacySales");

            migrationBuilder.DropColumn(
                name: "PatientCode",
                table: "PharmacySales");

            migrationBuilder.DropColumn(
                name: "PatientName",
                table: "PharmacySales");

            migrationBuilder.DropColumn(
                name: "PatientPhone",
                table: "PharmacySales");

            migrationBuilder.AlterColumn<int>(
                name: "PatientId",
                table: "PharmacySales",
                type: "integer",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "integer",
                oldNullable: true);

            migrationBuilder.AlterColumn<int>(
                name: "MedicineId",
                table: "PharmacySales",
                type: "integer",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "integer",
                oldNullable: true);

            migrationBuilder.AddForeignKey(
                name: "FK_PharmacySales_Medicines_MedicineId",
                table: "PharmacySales",
                column: "MedicineId",
                principalTable: "Medicines",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_PharmacySales_Patients_PatientId",
                table: "PharmacySales",
                column: "PatientId",
                principalTable: "Patients",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
