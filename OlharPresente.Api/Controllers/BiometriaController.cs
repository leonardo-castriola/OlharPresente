using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using OlharPresente.Api.Extensions;
using OlharPresente.Application.DTOs;
using OlharPresente.Application.Security;
using OlharPresente.Application.UseCases.Biometria;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Api.Controllers;

[ApiController]
[Route("api/biometria")]
[Authorize]
public class BiometriaController : ControllerBase
{
    [HttpGet("termo-atual")]
    public ActionResult<TermoConsentimentoBiometriaResponse> ObterTermoAtual(
        [FromServices] PoliticaRetencaoBiometriaOptions politica)
    {
        var diasRetencao = Math.Max(1, politica.DiasRetencao);
        return Ok(new TermoConsentimentoBiometriaResponse(
            VersaoTermo: politica.VersaoTermoAtual,
            FinalidadeTratamento: politica.FinalidadePadrao,
            DiasRetencao: diasRetencao,
            AvisoDescarteImagem: "A fotografia capturada é descartada imediatamente em memória após a extração do vetor matemático de 512 dimensões.",
            AvisoRevogacao: $"O vetor facial é retido por até {diasRetencao} dias (renovável em caso de recadastro) e pode ser revogado e excluído a qualquer momento pelo titular."));
    }

    [HttpPost]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(LimitesUploadImagemOptions.TamanhoMaximoBytesPadrao)]
    [RequestFormLimits(MultipartBodyLengthLimit = LimitesUploadImagemOptions.TamanhoMaximoBytesPadrao)]
    [EnableRateLimiting("BiometriaUpload")]
    public async Task<ActionResult<CadastroBiometriaResponse>> Cadastrar(
        [FromForm] bool consentimentoLgpdAceito,
        IFormFile imagem,
        [FromServices] ValidadorImagemUpload validadorImagem,
        [FromServices] CadastrarBiometriaUseCase useCase,
        CancellationToken cancellationToken)
    {
        if (imagem is null || imagem.Length == 0)
            throw new RegraNegocioException("É necessário enviar uma imagem facial.");

        var usuarioId = User.ObterUsuarioId();
        await using var stream = imagem.OpenReadStream();
        validadorImagem.Validar(stream, imagem.Length, imagem.ContentType);

        var resposta = await useCase.ExecutarAsync(
            usuarioId,
            consentimentoLgpdAceito,
            stream,
            imagem.FileName,
            imagem.ContentType,
            cancellationToken);

        return Ok(resposta);
    }

    [HttpGet("minha-auditoria")]
    public async Task<ActionResult<IReadOnlyList<AuditoriaConsentimentoResponse>>> ObterMinhaAuditoria(
        [FromServices] IAuditoriaConsentimentoRepositorio auditoriaRepositorio,
        CancellationToken cancellationToken)
    {
        var usuarioId = User.ObterUsuarioId();
        var historico = await auditoriaRepositorio.ListarPorUsuarioAsync(usuarioId, cancellationToken);

        var resposta = historico
            .Select(a => new AuditoriaConsentimentoResponse(
                a.Id,
                a.Acao.ToString(),
                a.VersaoTermo,
                a.Finalidade,
                a.OcorridoEmUtc,
                a.Observacao))
            .ToList();

        return Ok(resposta);
    }

    [HttpDelete]
    public async Task<IActionResult> Revogar(
        [FromServices] RevogarBiometriaUseCase useCase,
        CancellationToken cancellationToken)
    {
        var usuarioId = User.ObterUsuarioId();
        await useCase.ExecutarAsync(usuarioId, cancellationToken);
        return NoContent();
    }
}