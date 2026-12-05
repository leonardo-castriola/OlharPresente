using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OlharPresente.Api.Extensions;
using OlharPresente.Application.DTOs;
using OlharPresente.Application.UseCases.Autenticacao;

namespace OlharPresente.Api.Controllers;

[ApiController]
[Route("api/usuarios")]
[Authorize(Roles = "Administrador")]
public class UsuariosController(ILogger<UsuariosController> logger) : ControllerBase
{
    [HttpPatch("{usuarioId:guid}/perfil")]
    public async Task<ActionResult<UsuarioPerfilResponse>> AlterarPerfil(
        Guid usuarioId,
        [FromBody] AlterarPerfilUsuarioRequest request,
        [FromServices] AlterarPerfilUsuarioUseCase useCase,
        CancellationToken cancellationToken)
    {
        var operadorId = User.ObterUsuarioId();
        var resposta = await useCase.ExecutarAsync(operadorId, usuarioId, request, cancellationToken);

        logger.LogInformation(
            "Auditoria de perfil: Administrador {OperadorId} alterou o perfil do usuário {UsuarioAlvoId} ({Email}) para {NovoPerfil} em {OcorridoEmUtc:O}.",
            operadorId,
            resposta.UsuarioId,
            resposta.Email,
            resposta.Perfil,
            DateTime.UtcNow);

        return Ok(resposta);
    }
}
