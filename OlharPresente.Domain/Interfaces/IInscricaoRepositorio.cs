using OlharPresente.Domain.Entities;

namespace OlharPresente.Domain.Interfaces;

public interface IInscricaoRepositorio
{
    Task<Inscricao?> ObterPorEventoEUsuarioAsync(Guid eventoAulaId, Guid usuarioId, CancellationToken cancellationToken = default);
    Task<int> ContarConfirmadasNoEventoAsync(Guid eventoAulaId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Inscricao>> ListarPorUsuarioAsync(Guid usuarioId, CancellationToken cancellationToken = default);
    Task AdicionarAsync(Inscricao inscricao, CancellationToken cancellationToken = default);
}