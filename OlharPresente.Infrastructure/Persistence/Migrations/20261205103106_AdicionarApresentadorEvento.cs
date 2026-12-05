using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OlharPresente.Infrastructure.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261205103106_AdicionarApresentadorEvento : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "apresentador",
            table: "eventos_aulas",
            type: "character varying(150)",
            maxLength: 150,
            nullable: false,
            defaultValue: "");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "apresentador",
            table: "eventos_aulas");
    }
}
