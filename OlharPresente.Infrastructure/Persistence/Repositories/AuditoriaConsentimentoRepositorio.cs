using Microsoft.EntityFrameworkCore;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Interfaces;
using OlharPresente.Infrastructure.Persistence.Context;

namespace OlharPresente.Infrastructure.Persistence.Repositories;

public class AuditoriaConsentimentoRepositorio(OlharPresenteDbContext context) : IAuditoriaConsentimentoRepositorio
{
    public async Task AdicionarAsync(
        AuditoriaConsentimentoBiometrico registro,
        CancellationToken cancellationToken = default)
        => await context.AuditoriasConsentimentoBiometrico.AddAsync(registro, cancellationToken);

    public async Task<IReadOnlyList<AuditoriaConsentimentoBiometrico>> ListarPorUsuarioAsync(
        Guid usuarioId,
        CancellationToken cancellationToken = default)
        => await context.AuditoriasConsentimentoBiometrico
            .AsNoTracking()
            .Where(a => a.UsuarioId == usuarioId)
            .OrderByDescending(a => a.OcorridoEmUtc)
            .ToListAsync(cancellationToken);
}
