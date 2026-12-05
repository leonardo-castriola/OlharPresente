using OlharPresente.Domain.Entities;

namespace OlharPresente.Domain.Interfaces;

public interface IAuditoriaConsentimentoRepositorio
{
    Task AdicionarAsync(AuditoriaConsentimentoBiometrico registro, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AuditoriaConsentimentoBiometrico>> ListarPorUsuarioAsync(
        Guid usuarioId,
        CancellationToken cancellationToken = default);
}
