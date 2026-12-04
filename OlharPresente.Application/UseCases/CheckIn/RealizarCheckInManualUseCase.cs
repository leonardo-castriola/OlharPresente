using OlharPresente.Application.DTOs;
using OlharPresente.Application.Interfaces;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Application.UseCases.CheckIn;

public class RealizarCheckInManualUseCase(
    IEventoAulaRepositorio eventoRepositorio,
    IUsuarioRepositorio usuarioRepositorio,
    IInscricaoRepositorio inscricaoRepositorio,
    IRegistroPresencaRepositorio presencaRepositorio,
    INotificadorPresencaTempoReal notificador,
    IUnitOfWork unitOfWork)
{
    public async Task<CheckInResponse> ExecutarAsync(
        Guid eventoAulaId,
        Guid operadorId,
        CheckInFallbackManualRequest request,
        CancellationToken cancellationToken = default)
    {
        var evento = await eventoRepositorio.ObterPorIdAsync(eventoAulaId, cancellationToken)
            ?? throw new RegraNegocioException("Evento ou aula não encontrado.");

        evento.ValidarJanelaCheckIn(DateTime.UtcNow);

        var participante = await usuarioRepositorio.ObterPorDocumentoAsync(request.DocumentoParticipante.Trim(), cancellationToken)
            ?? throw new RegraNegocioException("Nenhum participante encontrado com o documento/matrícula informado.");

        var inscricao = await inscricaoRepositorio.ObterPorEventoEUsuarioAsync(eventoAulaId, participante.Id, cancellationToken)
            ?? throw new RegraNegocioException("Este participante não está inscrito neste evento.");

        if (inscricao.Status != EnumStatusInscricao.Confirmada)
            throw new RegraNegocioException("A inscrição deste participante está cancelada.");

        var presencaExistente = await presencaRepositorio.ObterPorInscricaoIdAsync(inscricao.Id, cancellationToken);
        if (presencaExistente is not null)
        {
            return new CheckInResponse(
                PresencaConfirmada: true,
                JaEstavaRegistrado: true,
                participante.Id,
                participante.NomeCompleto,
                presencaExistente.DataHoraCheckIn,
                presencaExistente.Metodo.ToString(),
                presencaExistente.NivelConfianca,
                $"Presença de {participante.NomeCompleto} já estava registrada.");
        }

        var registro = RegistroPresenca.CriarPorFallbackManual(inscricao.Id, operadorId);
        await presencaRepositorio.AdicionarAsync(registro, cancellationToken);
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);

        await notificador.NotificarNovoCheckInAsync(new NotificacaoCheckInDto(
            eventoAulaId,
            participante.Id,
            participante.NomeCompleto,
            participante.Documento,
            registro.DataHoraCheckIn,
            registro.Metodo.ToString(),
            null), cancellationToken);

        return new CheckInResponse(
            PresencaConfirmada: true,
            JaEstavaRegistrado: false,
            participante.Id,
            participante.NomeCompleto,
            registro.DataHoraCheckIn,
            registro.Metodo.ToString(),
            null,
            $"Check-in manual confirmado para {participante.NomeCompleto}.");
    }
}