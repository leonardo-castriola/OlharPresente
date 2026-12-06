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
        return await unitOfWork.ExecutarEmTransacaoAsync(async ct =>
        {
            var evento = await eventoRepositorio.ObterPorIdParaAtualizacaoAsync(eventoAulaId, ct)
                ?? throw new RegraNegocioException("Evento ou aula não encontrado.");

            if (evento.Status == EnumStatusEvento.Encerrado || evento.Status == EnumStatusEvento.Cancelado)
                throw new RegraNegocioException("As inscrições para este evento já foram encerradas.");

            if (evento.PrazoValidacaoExpirado(DateTime.UtcNow))
                throw new RegraNegocioException("As inscrições para este evento foram encerradas pois o prazo limite já expirou.");

            var inscricaoExistente = await inscricaoRepositorio.ObterPorEventoEUsuarioAsync(
                eventoAulaId, usuarioId, ct);

            if (inscricaoExistente is not null && inscricaoExistente.Status == EnumStatusInscricao.Confirmada)
                throw new RegraNegocioException("Você já está inscrito neste evento.");

            var totalInscritos = await inscricaoRepositorio.ContarConfirmadasNoEventoAsync(eventoAulaId, ct);
            if (totalInscritos >= evento.CapacidadeMaxima)
                throw new RegraNegocioException("Capacidade máxima de vagas atingida.");

            if (inscricaoExistente is not null)
            {
                inscricaoExistente.Reativar();
                await unitOfWork.SalvarAlteracoesAsync(ct);
                return inscricaoExistente.Id;
            }

            var novaInscricao = new Inscricao(eventoAulaId, usuarioId);
            await inscricaoRepositorio.AdicionarAsync(novaInscricao, ct);
            await unitOfWork.SalvarAlteracoesAsync(ct);

            return novaInscricao.Id;
        }, cancellationToken);
    }
}