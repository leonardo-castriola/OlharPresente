using OlharPresente.Domain.Entities;

namespace OlharPresente.Domain.Interfaces;

public interface IEventoAulaRepositorio
{
    Task<EventoAula?> ObterPorIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<EventoAula?> ObterPorIdParaAtualizacaoAsync(Guid id, CancellationToken cancellationToken = default);
    Task<EventoAula?> ObterComInscricoesAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<EventoAula>> ListarAbertosAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<EventoAula>> ListarTodosAsync(CancellationToken cancellationToken = default);
    Task<int> EncerrarExpiradosAsync(DateTime agoraUtc, CancellationToken cancellationToken = default);
    Task AdicionarAsync(EventoAula evento, CancellationToken cancellationToken = default);
    void Remover(EventoAula evento);
}