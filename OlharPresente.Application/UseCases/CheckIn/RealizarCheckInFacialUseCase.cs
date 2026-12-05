using OlharPresente.Application.DTOs;
using OlharPresente.Application.Interfaces;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Application.UseCases.CheckIn;

public class RealizarCheckInFacialUseCase(
    IEventoAulaRepositorio eventoRepositorio,
    IBiometriaFacialRepositorio biometriaRepositorio,
    IInscricaoRepositorio inscricaoRepositorio,
    IRegistroPresencaRepositorio presencaRepositorio,
    IUsuarioRepositorio usuarioRepositorio,
    IServicoVisaoComputacional servicoVisao,
    INotificadorPresencaTempoReal notificador,
    IUnitOfWork unitOfWork)
{
    // Limiar padrão de similaridade de cosseno para o modelo buffalo_s (0.65 = alta confiança)
    private const decimal LimiarSimilaridadeMinimo = 0.65m;

    public async Task<CheckInResponse> ExecutarAsync(
        Guid eventoAulaId,
        Stream fluxoImagem,
        string nomeArquivo,
        string contentType,
        CancellationToken cancellationToken = default)
    {
        var evento = await eventoRepositorio.ObterPorIdAsync(eventoAulaId, cancellationToken)
            ?? throw new RegraNegocioException("Evento ou aula não encontrado.");

        evento.ValidarJanelaCheckIn(DateTime.UtcNow);

        var resultadoVisao = await servicoVisao.ExtrairVetorFacialAsync(
            fluxoImagem, nomeArquivo, contentType, cancellationToken);

        if (!resultadoVisao.Sucesso || resultadoVisao.Vetor is null)
            throw new RegraNegocioException(resultadoVisao.MensagemErro ?? "Rosto não identificado na captura.");

        // Busca no pgvector apenas entre participantes inscritos neste evento (RN02)
        var correspondente = await biometriaRepositorio.BuscarMaisSimilarNoEventoAsync(
            eventoAulaId,
            resultadoVisao.Vetor,
            LimiarSimilaridadeMinimo,
            cancellationToken);

        if (correspondente is null)
            throw new RegraNegocioException("Rosto não reconhecido ou participante não inscrito neste evento.");

        var (usuarioId, nomeCompleto, similaridade) = correspondente.Value;

        var inscricao = await inscricaoRepositorio.ObterPorEventoEUsuarioAsync(eventoAulaId, usuarioId, cancellationToken)
            ?? throw new RegraNegocioException("Inscrição não localizada para o participante identificado.");

        if (inscricao.Status != EnumStatusInscricao.Confirmada)
            throw new RegraNegocioException("A inscrição deste participante encontra-se cancelada.");

        // Idempotência: se já passou pela câmera segundos atrás, retorna sucesso informativo sem duplicar
        var presencaExistente = await presencaRepositorio.ObterPorInscricaoIdAsync(inscricao.Id, cancellationToken);
        if (presencaExistente is not null)
        {
            return CriarRespostaJaRegistrado(usuarioId, nomeCompleto, presencaExistente);
        }

        var registro = RegistroPresenca.CriarPorReconhecimentoFacial(inscricao.Id, similaridade);
        try
        {
            await presencaRepositorio.AdicionarAsync(registro, cancellationToken);
            await unitOfWork.SalvarAlteracoesAsync(cancellationToken);
        }
        catch (ConflitoUnicidadeException)
        {
            // Corrida concorrente resolvida pela restrição única no banco: retorna o registro vencedor de forma idempotente sem renotificar
            var presencaConcorrente = await presencaRepositorio.ObterPorInscricaoIdAsync(inscricao.Id, cancellationToken);
            if (presencaConcorrente is not null)
            {
                return CriarRespostaJaRegistrado(usuarioId, nomeCompleto, presencaConcorrente);
            }

            throw;
        }

        var usuario = await usuarioRepositorio.ObterPorIdAsync(usuarioId, cancellationToken);

        await notificador.NotificarNovoCheckInAsync(new NotificacaoCheckInDto(
            eventoAulaId,
            usuarioId,
            nomeCompleto,
            usuario?.Documento ?? string.Empty,
            registro.DataHoraCheckIn,
            registro.Metodo.ToString(),
            similaridade), cancellationToken);

        return new CheckInResponse(
            PresencaConfirmada: true,
            JaEstavaRegistrado: false,
            usuarioId,
            nomeCompleto,
            registro.DataHoraCheckIn,
            registro.Metodo.ToString(),
            similaridade,
            $"Bem-vindo(a), {nomeCompleto}! Presença confirmada.");
    }

    private static CheckInResponse CriarRespostaJaRegistrado(
        Guid usuarioId,
        string nomeCompleto,
        RegistroPresenca presencaExistente) =>
        new(
            PresencaConfirmada: true,
            JaEstavaRegistrado: true,
            usuarioId,
            nomeCompleto,
            presencaExistente.DataHoraCheckIn,
            presencaExistente.Metodo.ToString(),
            presencaExistente.NivelConfianca,
            $"Presença de {nomeCompleto} já havia sido registrada anteriormente.");
}