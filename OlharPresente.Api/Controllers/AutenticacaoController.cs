using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OlharPresente.Application.DTOs;
using OlharPresente.Application.UseCases.Autenticacao;

namespace OlharPresente.Api.Controllers;

[ApiController]
[Route("api/autenticacao")]
public class AutenticacaoController : ControllerBase
{
    [HttpPost("registrar")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> Registrar(
        [FromBody] RegistrarUsuarioRequest request,
        [FromServices] RegistrarUsuarioUseCase useCase,
        CancellationToken cancellationToken)
    {
        var resposta = await useCase.ExecutarAsync(request, cancellationToken);
        return Created(string.Empty, resposta);
    }

    [HttpPost("registrar-administrador")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> RegistrarAdministrador(
        [FromBody] RegistrarAdministradorRequest request,
        [FromServices] RegistrarAdministradorUseCase useCase,
        CancellationToken cancellationToken)
    {
        var resposta = await useCase.ExecutarAsync(request, cancellationToken);
        return Created(string.Empty, resposta);
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> Login(
        [FromBody] LoginRequest request,
        [FromServices] LoginUseCase useCase,
        CancellationToken cancellationToken)
    {
        var resposta = await useCase.ExecutarAsync(request, cancellationToken);
        return Ok(resposta);
    }
}