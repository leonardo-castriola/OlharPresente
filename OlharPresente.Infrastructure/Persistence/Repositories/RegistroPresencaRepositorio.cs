using Microsoft.EntityFrameworkCore;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Interfaces;
using OlharPresente.Infrastructure.Persistence.Context;

namespace OlharPresente.Infrastructure.Persistence.Repositories;

public class RegistroPresencaRepositorio(OlharPresenteDbContext context) : IRegistroPresencaRepositorio
{
    public async Task<RegistroPresenca?> ObterPorInscricaoIdAsync(Guid inscricaoId, CancellationToken cancellationToken = default)
        => await context.RegistrosPresenca
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.InscricaoId == inscricaoId, cancellationToken);

    public async Task AdicionarAsync(RegistroPresenca registro, CancellationToken cancellationToken = default)
        => await context.RegistrosPresenca.AddAsync(registro, cancellationToken);
}