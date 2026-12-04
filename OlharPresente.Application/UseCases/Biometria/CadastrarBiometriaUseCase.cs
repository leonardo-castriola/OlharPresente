using OlharPresente.Application.DTOs;
using OlharPresente.Application.Interfaces;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Application.UseCases.Biometria;

public class CadastrarBiometriaUseCase(
    IUsuarioRepositorio usuarioRepositorio,
    IBiometriaFacialRepositorio biometriaRepositorio,
    IServicoVisaoComputacional servicoVisao,
    IUnitOfWork unitOfWork)
{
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

        var biometriaExistente = await biometriaRepositorio.ObterPorUsuarioIdAsync(usuario.Id, cancellationToken);

        if (biometriaExistente is null)
        {
            var novaBiometria = new BiometriaFacial(usuario.Id, resultadoVisao.Vetor, consentimentoLgpdAceito);
            await biometriaRepositorio.AdicionarAsync(novaBiometria, cancellationToken);
            await unitOfWork.SalvarAlteracoesAsync(cancellationToken);

            return new CadastroBiometriaResponse(
                usuario.Id,
                resultadoVisao.ConfiancaDeteccao ?? 0m,
                novaBiometria.AtualizadoEm,
                "Biometria facial cadastrada com sucesso. A imagem original foi descartada.");
        }

        biometriaExistente.AtualizarVetor(resultadoVisao.Vetor);
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);

        return new CadastroBiometriaResponse(
            usuario.Id,
            resultadoVisao.ConfiancaDeteccao ?? 0m,
            biometriaExistente.AtualizadoEm,
            "Biometria facial atualizada com sucesso.");
    }
}