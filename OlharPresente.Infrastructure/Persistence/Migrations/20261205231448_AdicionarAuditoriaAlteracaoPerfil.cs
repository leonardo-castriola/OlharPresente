using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OlharPresente.Infrastructure.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261205231448_AdicionarAuditoriaAlteracaoPerfil : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "auditoria_alteracao_perfil",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                operador_id = table.Column<Guid>(type: "uuid", nullable: false),
                usuario_alvo_id = table.Column<Guid>(type: "uuid", nullable: false),
                perfil_anterior = table.Column<int>(type: "integer", nullable: false),
                novo_perfil = table.Column<int>(type: "integer", nullable: false),
                ocorrido_em_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_auditoria_alteracao_perfil", x => x.id);
            });

        migrationBuilder.CreateIndex(
            name: "IX_auditoria_alteracao_perfil_operador_id",
            table: "auditoria_alteracao_perfil",
            column: "operador_id");

        migrationBuilder.CreateIndex(
            name: "IX_auditoria_alteracao_perfil_usuario_alvo_id_ocorrido_em_utc",
            table: "auditoria_alteracao_perfil",
            columns: new[] { "usuario_alvo_id", "ocorrido_em_utc" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "auditoria_alteracao_perfil");
    }
}
