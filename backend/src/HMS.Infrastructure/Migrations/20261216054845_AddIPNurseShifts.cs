using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HMS.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddIPNurseShifts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "DayNurseId",
                table: "IPAdmissions",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "NightNurseId",
                table: "IPAdmissions",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_IPAdmissions_DayNurseId",
                table: "IPAdmissions",
                column: "DayNurseId");

            migrationBuilder.CreateIndex(
                name: "IX_IPAdmissions_NightNurseId",
                table: "IPAdmissions",
                column: "NightNurseId");

            migrationBuilder.AddForeignKey(
                name: "FK_IPAdmissions_Nurses_DayNurseId",
                table: "IPAdmissions",
                column: "DayNurseId",
                principalTable: "Nurses",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_IPAdmissions_Nurses_NightNurseId",
                table: "IPAdmissions",
                column: "NightNurseId",
                principalTable: "Nurses",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_IPAdmissions_Nurses_DayNurseId",
                table: "IPAdmissions");

            migrationBuilder.DropForeignKey(
                name: "FK_IPAdmissions_Nurses_NightNurseId",
                table: "IPAdmissions");

            migrationBuilder.DropIndex(
                name: "IX_IPAdmissions_DayNurseId",
                table: "IPAdmissions");

            migrationBuilder.DropIndex(
                name: "IX_IPAdmissions_NightNurseId",
                table: "IPAdmissions");

            migrationBuilder.DropColumn(
                name: "DayNurseId",
                table: "IPAdmissions");

            migrationBuilder.DropColumn(
                name: "NightNurseId",
                table: "IPAdmissions");
        }
    }
}
