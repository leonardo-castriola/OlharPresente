using Microsoft.EntityFrameworkCore;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Interfaces;
using OlharPresente.Infrastructure.Persistence.Context;

namespace OlharPresente.Infrastructure.Persistence.Repositories;

public class EventoAulaRepositorio(OlharPresenteDbContext context) : IEventoAulaRepositorio
{
    public async Task<EventoAula?> ObterPorIdAsync(Guid id, CancellationToken cancellationToken = default)
        => await context.EventosAulas.FirstOrDefaultAsync(e => e.Id == id, cancellationToken);

    public async Task<EventoAula?> ObterPorIdParaAtualizacaoAsync(Guid id, CancellationToken cancellationToken = default)
        => await context.EventosAulas
            .FromSql($"SELECT * FROM eventos_aulas WHERE id = {id} FOR UPDATE")
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<EventoAula?> ObterComInscricoesAsync(Guid id, CancellationToken cancellationToken = default)
        => await context.EventosAulas
            .Include(e => e.Inscricoes)
                .ThenInclude(i => i.Usuario)
            .Include(e => e.Inscricoes)
                .ThenInclude(i => i.RegistroPresenca)
            .FirstOrDefaultAsync(e => e.Id == id, cancellationToken);

    public async Task<IReadOnlyList<EventoAula>> ListarAbertosAsync(CancellationToken cancellationToken = default)
        => await context.EventosAulas
            .Include(e => e.Inscricoes)
                .ThenInclude(i => i.RegistroPresenca)
            .Where(e => e.Status == EnumStatusEvento.Agendado || e.Status == EnumStatusEvento.EmAndamento)
            .OrderBy(e => e.DataHoraInicio)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<EventoAula>> ListarTodosAsync(CancellationToken cancellationToken = default)
        => await context.EventosAulas
            .Include(e => e.Inscricoes)
            .OrderByDescending(e => e.DataHoraInicio)
            .ToListAsync(cancellationToken);

    public async Task<int> EncerrarExpiradosAsync(DateTime agoraUtc, CancellationToken cancellationToken = default)
    {
        var candidatos = await context.EventosAulas
            .Where(e => (e.Status == EnumStatusEvento.Agendado || e.Status == EnumStatusEvento.EmAndamento)
                        && e.DataHoraFim <= agoraUtc
                        && (e.DataHoraLimiteReabertura == null || e.DataHoraLimiteReabertura <= agoraUtc))
            .ToListAsync(cancellationToken);

        var encerrados = 0;
        foreach (var evento in candidatos)
        {
            if (evento.PrazoValidacaoExpirado(agoraUtc))
            {
                evento.EncerrarEvento();
                encerrados++;
            }
        }

        if (encerrados > 0)
        {
            await context.SaveChangesAsync(cancellationToken);
        }

        return encerrados;
    }

    public async Task AdicionarAsync(EventoAula evento, CancellationToken cancellationToken = default)
        => await context.EventosAulas.AddAsync(evento, cancellationToken);

    public void Remover(EventoAula evento)
        => context.EventosAulas.Remove(evento);
}