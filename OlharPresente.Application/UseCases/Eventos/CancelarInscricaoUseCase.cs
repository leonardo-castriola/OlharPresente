using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Application.UseCases.Eventos;

public class CancelarInscricaoUseCase(
    IEventoAulaRepositorio eventoRepositorio,
    IInscricaoRepositorio inscricaoRepositorio,
    IUnitOfWork unitOfWork)
{
    public async Task ExecutarAsync(
        Guid eventoAulaId,
        Guid usuarioId,
        CancellationToken cancellationToken = default)
    {
        var evento = await eventoRepositorio.ObterPorIdAsync(eventoAulaId, cancellationToken)
            ?? throw new RegraNegocioException("Evento ou aula não encontrado.");

        if (evento.Status == EnumStatusEvento.Encerrado || evento.Status == EnumStatusEvento.Cancelado)
            throw new RegraNegocioException("Não é possível desfazer inscrição em um evento já encerrado ou cancelado.");

        if (evento.PrazoValidacaoExpirado(DateTime.UtcNow))
            throw new RegraNegocioException("Não é possível desfazer inscrição pois o prazo deste evento já expirou.");

        var inscricao = await inscricaoRepositorio.ObterPorEventoEUsuarioAsync(
            eventoAulaId, usuarioId, cancellationToken);

        if (inscricao is null || inscricao.Status != EnumStatusInscricao.Confirmada)
            throw new RegraNegocioException("Você não possui inscrição ativa neste evento.");

        inscricao.Cancelar();
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);
    }
}
