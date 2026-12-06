using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Application.UseCases.Eventos;

public class InscreverParticipanteUseCase(
    IEventoAulaRepositorio eventoRepositorio,
    IInscricaoRepositorio inscricaoRepositorio,
    IUnitOfWork unitOfWork)
{
    public async Task<Guid> ExecutarAsync(
        Guid eventoAulaId,
        Guid usuarioId,
        CancellationToken cancellationToken = default)
    {
        var evento = await eventoRepositorio.ObterPorIdAsync(eventoAulaId, cancellationToken)
            ?? throw new RegraNegocioException("Evento ou aula não encontrado.");

        if (evento.Status == EnumStatusEvento.Encerrado || evento.Status == EnumStatusEvento.Cancelado)
            throw new RegraNegocioException("As inscrições para este evento já foram encerradas.");

        var inscricaoExistente = await inscricaoRepositorio.ObterPorEventoEUsuarioAsync(
            eventoAulaId, usuarioId, cancellationToken);

        if (inscricaoExistente is not null && inscricaoExistente.Status == EnumStatusInscricao.Confirmada)
            throw new RegraNegocioException("Você já está inscrito neste evento.");

        var totalInscritos = await inscricaoRepositorio.ContarConfirmadasNoEventoAsync(eventoAulaId, cancellationToken);
        if (totalInscritos >= evento.CapacidadeMaxima)
            throw new RegraNegocioException("Capacidade máxima de vagas atingida.");

        if (inscricaoExistente is not null)
        {
            inscricaoExistente.Reativar();
            await unitOfWork.SalvarAlteracoesAsync(cancellationToken);
            return inscricaoExistente.Id;
        }

        var novaInscricao = new Inscricao(eventoAulaId, usuarioId);
        await inscricaoRepositorio.AdicionarAsync(novaInscricao, cancellationToken);
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);

        return novaInscricao.Id;
    }
}