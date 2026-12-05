using OlharPresente.Domain.Entities;

namespace OlharPresente.Domain.Interfaces;

public interface IAuditoriaAlteracaoPerfilRepositorio
{
    Task AdicionarAsync(AuditoriaAlteracaoPerfil registro, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AuditoriaAlteracaoPerfil>> ListarPorUsuarioAlvoAsync(
        Guid usuarioAlvoId,
        CancellationToken cancellationToken = default);
}
