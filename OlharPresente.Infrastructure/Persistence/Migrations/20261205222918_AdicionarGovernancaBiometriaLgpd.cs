using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OlharPresente.Infrastructure.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261205222918_AdicionarGovernancaBiometriaLgpd : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<DateTime>(
            name: "data_expiracao_retencao",
            table: "biometrias_faciais",
            type: "timestamp with time zone",
            nullable: false,
            defaultValueSql: "NOW() + INTERVAL '365 days'");

        migrationBuilder.AddColumn<string>(
            name: "finalidade_tratamento",
            table: "biometrias_faciais",
            type: "character varying(300)",
            maxLength: 300,
            nullable: false,
            defaultValue: "Identificação biométrica por vetor facial (512 dimensões) exclusivamente para controle de presença nos eventos e aulas em que o titular estiver inscrito.");

        migrationBuilder.AddColumn<string>(
            name: "versao_termo_consentimento",
            table: "biometrias_faciais",
            type: "character varying(20)",
            maxLength: 20,
            nullable: false,
            defaultValue: "1.0");

        migrationBuilder.CreateTable(
            name: "auditoria_consentimento_biometrico",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                usuario_id = table.Column<Guid>(type: "uuid", nullable: false),
                acao = table.Column<int>(type: "integer", nullable: false),
                versao_termo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                finalidade = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                ocorrido_em_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                observacao = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_auditoria_consentimento_biometrico", x => x.id);
            });

        migrationBuilder.CreateIndex(
            name: "IX_biometrias_faciais_data_expiracao_retencao",
            table: "biometrias_faciais",
            column: "data_expiracao_retencao");

        migrationBuilder.CreateIndex(
            name: "IX_auditoria_consentimento_biometrico_usuario_id_ocorrido_em_u~",
            table: "auditoria_consentimento_biometrico",
            columns: new[] { "usuario_id", "ocorrido_em_utc" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "auditoria_consentimento_biometrico");

        migrationBuilder.DropIndex(
            name: "IX_biometrias_faciais_data_expiracao_retencao",
            table: "biometrias_faciais");

        migrationBuilder.DropColumn(
            name: "data_expiracao_retencao",
            table: "biometrias_faciais");

        migrationBuilder.DropColumn(
            name: "finalidade_tratamento",
            table: "biometrias_faciais");

        migrationBuilder.DropColumn(
            name: "versao_termo_consentimento",
            table: "biometrias_faciais");
    }
}
