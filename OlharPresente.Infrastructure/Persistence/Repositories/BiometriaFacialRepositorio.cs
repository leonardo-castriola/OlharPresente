using Microsoft.EntityFrameworkCore;
using Npgsql;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Interfaces;
using OlharPresente.Infrastructure.Persistence.Context;
using Pgvector;

namespace OlharPresente.Infrastructure.Persistence.Repositories;

public class BiometriaFacialRepositorio(OlharPresenteDbContext context) : IBiometriaFacialRepositorio
{
    public async Task<BiometriaFacial?> ObterPorUsuarioIdAsync(Guid usuarioId, CancellationToken cancellationToken = default)
        => await context.BiometriasFaciais.FirstOrDefaultAsync(b => b.UsuarioId == usuarioId, cancellationToken);

    public async Task<(Guid UsuarioId, string NomeCompleto, decimal Similaridade)?> BuscarMaisSimilarNoEventoAsync(
        Guid eventoAulaId,
        float[] vetorCapturado,
        decimal limiarMinimo,
        CancellationToken cancellationToken = default)
    {
        var vetorParametro = new Vector(vetorCapturado);

        const string sql = """
            SELECT 
                u.id AS usuario_id,
                u.nome_completo,
                ROUND((1 - (b.vetor_facial <=> @vetor))::numeric, 4) AS similaridade
            FROM biometrias_faciais b
            INNER JOIN usuarios u ON u.id = b.usuario_id
            INNER JOIN inscricoes i ON i.usuario_id = u.id
            WHERE i.evento_aula_id = @eventoId
              AND i.status = @statusConfirmada
              AND u.ativo = TRUE
              AND b.data_expiracao_retencao > NOW()
              AND (1 - (b.vetor_facial <=> @vetor)) >= @limiar
            ORDER BY b.vetor_facial <=> @vetor ASC
            LIMIT 1;
            """;

        var conexao = (NpgsqlConnection)context.Database.GetDbConnection();
        if (conexao.State != System.Data.ConnectionState.Open)
            await conexao.OpenAsync(cancellationToken);

        await using var comando = new NpgsqlCommand(sql, conexao);
        comando.Parameters.AddWithValue("vetor", vetorParametro);
        comando.Parameters.AddWithValue("eventoId", eventoAulaId);
        comando.Parameters.AddWithValue("statusConfirmada", (int)EnumStatusInscricao.Confirmada);
        comando.Parameters.AddWithValue("limiar", limiarMinimo);

        await using var reader = await comando.ExecuteReaderAsync(cancellationToken);
        if (await reader.ReadAsync(cancellationToken))
        {
            var usuarioId = reader.GetGuid(0);
            var nomeCompleto = reader.GetString(1);
            var similaridade = reader.GetDecimal(2);
            return (usuarioId, nomeCompleto, similaridade);
        }

        return null;
    }

    public async Task AdicionarAsync(BiometriaFacial biometria, CancellationToken cancellationToken = default)
        => await context.BiometriasFaciais.AddAsync(biometria, cancellationToken);

    public async Task<IReadOnlyList<BiometriaFacial>> ListarExpiradasAsync(
        DateTime referenciaUtc,
        int limite = 100,
        CancellationToken cancellationToken = default)
        => await context.BiometriasFaciais
            .Where(b => b.DataExpiracaoRetencao <= referenciaUtc)
            .OrderBy(b => b.DataExpiracaoRetencao)
            .Take(limite)
            .ToListAsync(cancellationToken);

    public void Remover(BiometriaFacial biometria)
        => context.BiometriasFaciais.Remove(biometria);
}