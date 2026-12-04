using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OlharPresente.Api.Extensions;
using OlharPresente.Application.DTOs;
using OlharPresente.Application.UseCases.Eventos;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Api.Controllers;

[ApiController]
[Route("api/eventos")]
[Authorize]
public class EventosController : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<EventoAulaResponse>>> ListarAbertos(
        [FromServices] IEventoAulaRepositorio eventoRepositorio,
        CancellationToken cancellationToken)
    {
        var eventos = await eventoRepositorio.ListarAbertosAsync(cancellationToken);

        var resposta = eventos.Select(e => new EventoAulaResponse(
            e.Id,
            e.Titulo,
            e.Descricao,
            e.Local,
            e.DataHoraInicio,
            e.DataHoraFim,
            e.CapacidadeMaxima,
            e.Inscricoes.Count,
            e.Status)).ToList();

        return Ok(resposta);
    }

    [HttpPost]
    [Authorize(Roles = "Administrador")]
    public async Task<ActionResult<EventoAulaResponse>> Criar(
        [FromBody] CriarEventoAulaRequest request,
        [FromServices] CriarEventoAulaUseCase useCase,
        CancellationToken cancellationToken)
    {
        var organizadorId = User.ObterUsuarioId();
        var resposta = await useCase.ExecutarAsync(organizadorId, request, cancellationToken);
        return CreatedAtAction(nameof(ObterDetalhesPresenca), new { eventoId = resposta.Id }, resposta);
    }

    [HttpPatch("{eventoId:guid}/iniciar")]
    [Authorize(Roles = "Administrador")]
    public async Task<IActionResult> Iniciar(
        Guid eventoId,
        [FromServices] IEventoAulaRepositorio eventoRepositorio,
        [FromServices] IUnitOfWork unitOfWork,
        CancellationToken cancellationToken)
    {
        var evento = await eventoRepositorio.ObterPorIdAsync(eventoId, cancellationToken)
            ?? throw new RegraNegocioException("Evento não encontrado.");

        evento.IniciarEvento();
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);
        return NoContent();
    }

    [HttpPatch("{eventoId:guid}/encerrar")]
    [Authorize(Roles = "Administrador")]
    public async Task<IActionResult> Encerrar(
        Guid eventoId,
        [FromServices] IEventoAulaRepositorio eventoRepositorio,
        [FromServices] IUnitOfWork unitOfWork,
        CancellationToken cancellationToken)
    {
        var evento = await eventoRepositorio.ObterPorIdAsync(eventoId, cancellationToken)
            ?? throw new RegraNegocioException("Evento não encontrado.");

        evento.EncerrarEvento();
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);
        return NoContent();
    }

    [HttpPost("{eventoId:guid}/inscrever")]
    public async Task<IActionResult> Inscrever(
        Guid eventoId,
        [FromServices] InscreverParticipanteUseCase useCase,
        CancellationToken cancellationToken)
    {
        var usuarioId = User.ObterUsuarioId();
        var inscricaoId = await useCase.ExecutarAsync(eventoId, usuarioId, cancellationToken);
        return Ok(new { inscricaoId, mensagem = "Inscrição confirmada com sucesso." });
    }

    [HttpGet("{eventoId:guid}/presencas")]
    [Authorize(Roles = "Administrador")]
    public async Task<ActionResult<IReadOnlyList<InscritoPresencaDto>>> ObterDetalhesPresenca(
        Guid eventoId,
        [FromServices] IEventoAulaRepositorio eventoRepositorio,
        CancellationToken cancellationToken)
    {
        var evento = await eventoRepositorio.ObterComInscricoesAsync(eventoId, cancellationToken)
            ?? throw new RegraNegocioException("Evento não encontrado.");

        var lista = evento.Inscricoes.Select(i => new InscritoPresencaDto(
            i.Id,
            i.UsuarioId,
            i.Usuario?.NomeCompleto ?? string.Empty,
            i.Usuario?.Documento ?? string.Empty,
            i.RegistroPresenca is not null,
            i.RegistroPresenca?.DataHoraCheckIn,
            i.RegistroPresenca?.Metodo.ToString(),
            i.RegistroPresenca?.NivelConfianca)).ToList();

        return Ok(lista);
    }
}