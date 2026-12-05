using Microsoft.EntityFrameworkCore;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Interfaces;
using OlharPresente.Infrastructure.Persistence.Context;

namespace OlharPresente.Infrastructure.Persistence.Repositories;

public class AuditoriaAlteracaoPerfilRepositorio(OlharPresenteDbContext context) : IAuditoriaAlteracaoPerfilRepositorio
{
    public async Task AdicionarAsync(
        AuditoriaAlteracaoPerfil registro,
        CancellationToken cancellationToken = default)
        => await context.AuditoriasAlteracaoPerfil.AddAsync(registro, cancellationToken);

    public async Task<IReadOnlyList<AuditoriaAlteracaoPerfil>> ListarPorUsuarioAlvoAsync(
        Guid usuarioAlvoId,
        CancellationToken cancellationToken = default)
        => await context.AuditoriasAlteracaoPerfil
            .AsNoTracking()
            .Where(a => a.UsuarioAlvoId == usuarioAlvoId)
            .OrderByDescending(a => a.OcorridoEmUtc)
            .ToListAsync(cancellationToken);
}
