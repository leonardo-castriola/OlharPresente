using OlharPresente.Domain.Entities;

namespace OlharPresente.Domain.Interfaces;

public interface IRegistroPresencaRepositorio
{
    Task<RegistroPresenca?> ObterPorInscricaoIdAsync(Guid inscricaoId, CancellationToken cancellationToken = default);
    Task AdicionarAsync(RegistroPresenca registro, CancellationToken cancellationToken = default);
}