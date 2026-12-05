using OlharPresente.Domain.Entities;

namespace OlharPresente.Domain.Interfaces;

public interface IBiometriaFacialRepositorio
{
    Task<BiometriaFacial?> ObterPorUsuarioIdAsync(Guid usuarioId, CancellationToken cancellationToken = default);
    Task<(Guid UsuarioId, string NomeCompleto, decimal Similaridade)?> BuscarMaisSimilarNoEventoAsync(
        Guid eventoAulaId,
        float[] vetorCapturado,
        decimal limiarMinimo,
        CancellationToken cancellationToken = default);
    Task AdicionarAsync(BiometriaFacial biometria, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<BiometriaFacial>> ListarExpiradasAsync(
        DateTime referenciaUtc,
        int limite = 100,
        CancellationToken cancellationToken = default);
    void Remover(BiometriaFacial biometria);
}