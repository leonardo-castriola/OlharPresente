using Microsoft.EntityFrameworkCore;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Interfaces;
using OlharPresente.Infrastructure.Persistence.Context;

namespace OlharPresente.Infrastructure.Persistence.Repositories;

public class InscricaoRepositorio(OlharPresenteDbContext context) : IInscricaoRepositorio
{
    public async Task<Inscricao?> ObterPorEventoEUsuarioAsync(Guid eventoAulaId, Guid usuarioId, CancellationToken cancellationToken = default)
        => await context.Inscricoes
            .Include(i => i.RegistroPresenca)
            .FirstOrDefaultAsync(i => i.EventoAulaId == eventoAulaId && i.UsuarioId == usuarioId, cancellationToken);

    public async Task<int> ContarConfirmadasNoEventoAsync(Guid eventoAulaId, CancellationToken cancellationToken = default)
        => await context.Inscricoes
            .CountAsync(i => i.EventoAulaId == eventoAulaId && i.Status == EnumStatusInscricao.Confirmada, cancellationToken);

    public async Task<IReadOnlyList<Inscricao>> ListarPorUsuarioAsync(Guid usuarioId, CancellationToken cancellationToken = default)
        => await context.Inscricoes
            .Include(i => i.EventoAula)
            .Include(i => i.RegistroPresenca)
            .Where(i => i.UsuarioId == usuarioId)
            .OrderByDescending(i => i.DataInscricao)
            .ToListAsync(cancellationToken);

    public async Task AdicionarAsync(Inscricao inscricao, CancellationToken cancellationToken = default)
        => await context.Inscricoes.AddAsync(inscricao, cancellationToken);
}