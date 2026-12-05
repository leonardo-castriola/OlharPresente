using OlharPresente.Application.DTOs;
using OlharPresente.Application.Interfaces;
using OlharPresente.Application.Security;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Application.UseCases.Biometria;

public class CadastrarBiometriaUseCase(
    IUsuarioRepositorio usuarioRepositorio,
    IBiometriaFacialRepositorio biometriaRepositorio,
    IAuditoriaConsentimentoRepositorio auditoriaRepositorio,
    IServicoVisaoComputacional servicoVisao,
    IUnitOfWork unitOfWork,
    PoliticaRetencaoBiometriaOptions? politica = null)
{
    private readonly PoliticaRetencaoBiometriaOptions _politica = politica ?? new PoliticaRetencaoBiometriaOptions();

    public async Task<CadastroBiometriaResponse> ExecutarAsync(
        Guid usuarioId,
        bool consentimentoLgpdAceito,
        Stream fluxoImagem,
        string nomeArquivo,
        string contentType,
        CancellationToken cancellationToken = default)
    {
        if (!consentimentoLgpdAceito)
            throw new RegraNegocioException("Você precisa aceitar o termo de consentimento LGPD antes de enviar sua foto.");

        var usuario = await usuarioRepositorio.ObterPorIdAsync(usuarioId, cancellationToken)
            ?? throw new RegraNegocioException("Usuário não encontrado.");

        var resultadoVisao = await servicoVisao.ExtrairVetorFacialAsync(
            fluxoImagem, nomeArquivo, contentType, cancellationToken);

        if (!resultadoVisao.Sucesso || resultadoVisao.Vetor is null)
            throw new RegraNegocioException(resultadoVisao.MensagemErro ?? "Não foi possível processar o rosto na imagem.");

        var diasRetencao = Math.Max(1, _politica.DiasRetencao);
        var dataExpiracao = DateTime.UtcNow.AddDays(diasRetencao);
        var versaoTermo = _politica.VersaoTermoAtual;
        var finalidade = _politica.FinalidadePadrao;

        var biometriaExistente = await biometriaRepositorio.ObterPorUsuarioIdAsync(usuario.Id, cancellationToken);

        if (biometriaExistente is null)
        {
            var novaBiometria = new BiometriaFacial(
                usuario.Id,
                resultadoVisao.Vetor,
                consentimentoLgpdAceito,
                versaoTermo,
                finalidade,
                dataExpiracao);

            var auditoria = new AuditoriaConsentimentoBiometrico(
                usuario.Id,
                EnumAcaoConsentimento.Concedido,
                novaBiometria.VersaoTermoConsentimento,
                novaBiometria.FinalidadeTratamento,
                $"Consentimento concedido pelo titular. Retenção prevista até {novaBiometria.DataExpiracaoRetencao:yyyy-MM-dd} UTC.");

            await biometriaRepositorio.AdicionarAsync(novaBiometria, cancellationToken);
            await auditoriaRepositorio.AdicionarAsync(auditoria, cancellationToken);
            await unitOfWork.SalvarAlteracoesAsync(cancellationToken);

            return new CadastroBiometriaResponse(
                usuario.Id,
                resultadoVisao.ConfiancaDeteccao ?? 0m,
                novaBiometria.AtualizadoEm,
                "Biometria facial cadastrada com sucesso. A imagem original foi descartada.",
                novaBiometria.VersaoTermoConsentimento,
                novaBiometria.DataExpiracaoRetencao);
        }

        biometriaExistente.AtualizarVetor(
            resultadoVisao.Vetor,
            versaoTermo,
            finalidade,
            dataExpiracao);

        var auditoriaAtualizacao = new AuditoriaConsentimentoBiometrico(
            usuario.Id,
            EnumAcaoConsentimento.Atualizado,
            biometriaExistente.VersaoTermoConsentimento,
            biometriaExistente.FinalidadeTratamento,
            $"Vetor biométrico atualizado pelo titular. Nova retenção prevista até {biometriaExistente.DataExpiracaoRetencao:yyyy-MM-dd} UTC.");

        await auditoriaRepositorio.AdicionarAsync(auditoriaAtualizacao, cancellationToken);
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);

        return new CadastroBiometriaResponse(
            usuario.Id,
            resultadoVisao.ConfiancaDeteccao ?? 0m,
            biometriaExistente.AtualizadoEm,
            "Biometria facial atualizada com sucesso.",
            biometriaExistente.VersaoTermoConsentimento,
            biometriaExistente.DataExpiracaoRetencao);
    }
}
