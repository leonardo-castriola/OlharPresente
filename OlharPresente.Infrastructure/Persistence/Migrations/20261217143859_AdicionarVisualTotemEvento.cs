using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OlharPresente.Infrastructure.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261217143859_AdicionarVisualTotemEvento : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "totem_ajuste_imagem",
            table: "eventos_aulas",
            type: "character varying(20)",
            maxLength: 20,
            nullable: false,
            defaultValue: "cover");

        migrationBuilder.AddColumn<int>(
            name: "totem_cooldown_segundos",
            table: "eventos_aulas",
            type: "integer",
            nullable: false,
            defaultValue: 4);

        migrationBuilder.AddColumn<string>(
            name: "totem_cor_fundo",
            table: "eventos_aulas",
            type: "character varying(20)",
            maxLength: 20,
            nullable: false,
            defaultValue: "#0f172a");

        migrationBuilder.AddColumn<string>(
            name: "totem_imagem_base64",
            table: "eventos_aulas",
            type: "text",
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "totem_modo_operacao",
            table: "eventos_aulas",
            type: "character varying(30)",
            maxLength: 30,
            nullable: false,
            defaultValue: "atendente");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "totem_ajuste_imagem",
            table: "eventos_aulas");

        migrationBuilder.DropColumn(
            name: "totem_cooldown_segundos",
            table: "eventos_aulas");

        migrationBuilder.DropColumn(
            name: "totem_cor_fundo",
            table: "eventos_aulas");

        migrationBuilder.DropColumn(
            name: "totem_imagem_base64",
            table: "eventos_aulas");

        migrationBuilder.DropColumn(
            name: "totem_modo_operacao",
            table: "eventos_aulas");
    }
}
