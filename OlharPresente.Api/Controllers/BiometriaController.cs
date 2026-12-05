using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using OlharPresente.Api.Extensions;
using OlharPresente.Application.DTOs;
using OlharPresente.Application.Security;
using OlharPresente.Application.UseCases.Biometria;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Api.Controllers;

[ApiController]
[Route("api/biometria")]
[Authorize]
public class BiometriaController : ControllerBase
{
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