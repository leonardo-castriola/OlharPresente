using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Pgvector;

#nullable disable

namespace OlharPresente.Infrastructure.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261204170339_InitialCreate : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AlterDatabase()
            .Annotation("Npgsql:PostgresExtension:vector", ",,");

        migrationBuilder.CreateTable(
            name: "eventos_aulas",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                organizador_id = table.Column<Guid>(type: "uuid", nullable: false),
                titulo = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                descricao = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                local = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                data_hora_inicio = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                data_hora_fim = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                tolerancia_antes = table.Column<int>(type: "integer", nullable: false),
                tolerancia_depois = table.Column<int>(type: "integer", nullable: false),
                capacidade_maxima = table.Column<int>(type: "integer", nullable: false),
                status = table.Column<int>(type: "integer", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_eventos_aulas", x => x.id);
            });

        migrationBuilder.CreateTable(
            name: "usuarios",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                nome_completo = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                email = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                documento = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                senha_hash = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                perfil = table.Column<int>(type: "integer", nullable: false),
                ativo = table.Column<bool>(type: "boolean", nullable: false),
                criado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_usuarios", x => x.id);
            });

        migrationBuilder.CreateTable(
            name: "biometrias_faciais",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                usuario_id = table.Column<Guid>(type: "uuid", nullable: false),
                vetor_facial = table.Column<Vector>(type: "vector(512)", nullable: false),
                consentimento_lgpd = table.Column<bool>(type: "boolean", nullable: false),
                data_consentimento = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                atualizado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_biometrias_faciais", x => x.id);
                table.ForeignKey(
                    name: "FK_biometrias_faciais_usuarios_usuario_id",
                    column: x => x.usuario_id,
                    principalTable: "usuarios",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "inscricoes",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                evento_aula_id = table.Column<Guid>(type: "uuid", nullable: false),
                usuario_id = table.Column<Guid>(type: "uuid", nullable: false),
                data_inscricao = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                status = table.Column<int>(type: "integer", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_inscricoes", x => x.id);
                table.ForeignKey(
                    name: "FK_inscricoes_eventos_aulas_evento_aula_id",
                    column: x => x.evento_aula_id,
                    principalTable: "eventos_aulas",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_inscricoes_usuarios_usuario_id",
                    column: x => x.usuario_id,
                    principalTable: "usuarios",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "registros_presenca",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                inscricao_id = table.Column<Guid>(type: "uuid", nullable: false),
                data_hora_checkin = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                metodo = table.Column<int>(type: "integer", nullable: false),
                nivel_confianca = table.Column<decimal>(type: "numeric(5,4)", precision: 5, scale: 4, nullable: true),
                operador_fallback_id = table.Column<Guid>(type: "uuid", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_registros_presenca", x => x.id);
                table.ForeignKey(
                    name: "FK_registros_presenca_inscricoes_inscricao_id",
                    column: x => x.inscricao_id,
                    principalTable: "inscricoes",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_biometrias_faciais_usuario_id",
            table: "biometrias_faciais",
            column: "usuario_id",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_biometrias_faciais_vetor_facial",
            table: "biometrias_faciais",
            column: "vetor_facial")
            .Annotation("Npgsql:IndexMethod", "hnsw")
            .Annotation("Npgsql:IndexOperators", new[] { "vector_cosine_ops" });

        migrationBuilder.CreateIndex(
            name: "IX_eventos_aulas_status_data_hora_inicio",
            table: "eventos_aulas",
            columns: new[] { "status", "data_hora_inicio" });

        migrationBuilder.CreateIndex(
            name: "IX_inscricoes_evento_aula_id_usuario_id",
            table: "inscricoes",
            columns: new[] { "evento_aula_id", "usuario_id" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_inscricoes_usuario_id",
            table: "inscricoes",
            column: "usuario_id");

        migrationBuilder.CreateIndex(
            name: "IX_registros_presenca_inscricao_id",
            table: "registros_presenca",
            column: "inscricao_id",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_usuarios_documento",
            table: "usuarios",
            column: "documento",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_usuarios_email",
            table: "usuarios",
            column: "email",
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "biometrias_faciais");

        migrationBuilder.DropTable(
            name: "registros_presenca");

        migrationBuilder.DropTable(
            name: "inscricoes");

        migrationBuilder.DropTable(
            name: "eventos_aulas");

        migrationBuilder.DropTable(
            name: "usuarios");

        migrationBuilder.AlterDatabase()
            .OldAnnotation("Npgsql:PostgresExtension:vector", ",,");
    }
}
