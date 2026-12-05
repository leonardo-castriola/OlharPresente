using OlharPresente.Application.DTOs;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Application.UseCases.Eventos;

public class CriarEventoAulaUseCase(
    IEventoAulaRepositorio eventoRepositorio,
    IUnitOfWork unitOfWork)
{
    public async Task<EventoAulaResponse> ExecutarAsync(
        Guid organizadorId,
        CriarEventoAulaRequest request,
        CancellationToken cancellationToken = default)
    {
        var evento = new EventoAula(
            organizadorId,
            request.Titulo,
            request.Descricao,
            request.Local,
            request.DataHoraInicio,
            request.DataHoraFim,
            request.ToleranciaMinutosAntes,
            request.ToleranciaMinutosDepois,
            request.CapacidadeMaxima,
            request.Apresentador);

        await eventoRepositorio.AdicionarAsync(evento, cancellationToken);
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);

        return new EventoAulaResponse(
            evento.Id,
            evento.Titulo,
            evento.Descricao,
            evento.Local,
            evento.DataHoraInicio,
            evento.DataHoraFim,
            evento.CapacidadeMaxima,
            TotalInscritos: 0,
            evento.Status,
            evento.ToleranciaMinutosAntes,
            evento.ToleranciaMinutosDepois,
            evento.Apresentador);
    }
}