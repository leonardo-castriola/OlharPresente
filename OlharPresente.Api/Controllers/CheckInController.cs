using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using OlharPresente.Api.Extensions;
using OlharPresente.Application.DTOs;
using OlharPresente.Application.Security;
using OlharPresente.Application.UseCases.CheckIn;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Api.Controllers;

[ApiController]
[Route("api/eventos/{eventoId:guid}/check-in")]
[Authorize(Roles = "Administrador")]
public class CheckInController : ControllerBase
{
    [HttpPost("facial")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(LimitesUploadImagemOptions.TamanhoMaximoBytesPadrao)]
    [RequestFormLimits(MultipartBodyLengthLimit = LimitesUploadImagemOptions.TamanhoMaximoBytesPadrao)]
    [EnableRateLimiting("CheckInFacial")]
    public async Task<ActionResult<CheckInResponse>> CheckInFacial(
        Guid eventoId,
        IFormFile imagem,
        [FromServices] ValidadorImagemUpload validadorImagem,
        [FromServices] RealizarCheckInFacialUseCase useCase,
        CancellationToken cancellationToken)
    {
        if (imagem is null || imagem.Length == 0)
            throw new RegraNegocioException("Frame facial não enviado pelo terminal.");

        await using var stream = imagem.OpenReadStream();
        validadorImagem.Validar(stream, imagem.Length, imagem.ContentType);

        var resposta = await useCase.ExecutarAsync(
            eventoId,
            stream,
            imagem.FileName,
            imagem.ContentType,
            cancellationToken);

        return Ok(resposta);
    }

    [HttpPost("manual")]
    public async Task<ActionResult<CheckInResponse>> CheckInManual(
        Guid eventoId,
        [FromBody] CheckInFallbackManualRequest request,
        [FromServices] RealizarCheckInManualUseCase useCase,
        CancellationToken cancellationToken)
    {
        var operadorId = User.ObterUsuarioId();
        var resposta = await useCase.ExecutarAsync(eventoId, operadorId, request, cancellationToken);
        return Ok(resposta);
    }
}