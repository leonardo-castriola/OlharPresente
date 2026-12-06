using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OlharPresente.Infrastructure.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261206125602_AdicionarReaberturaTemporariaEvento : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<DateTime>(
            name: "data_hora_limite_reabertura",
            table: "eventos_aulas",
            type: "timestamp with time zone",
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "data_hora_limite_reabertura",
            table: "eventos_aulas");
    }
}
