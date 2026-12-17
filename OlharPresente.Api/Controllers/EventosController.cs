using System.Globalization;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OlharPresente.Api.Extensions;
using OlharPresente.Application.DTOs;
using OlharPresente.Application.Interfaces;
using OlharPresente.Application.UseCases.Eventos;
using OlharPresente.Domain.Enums;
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
        var usuarioId = User.ObterUsuarioId();
        var agoraUtc = DateTime.UtcNow;
        await eventoRepositorio.EncerrarExpiradosAsync(agoraUtc, cancellationToken);
        var eventos = await eventoRepositorio.ListarAbertosAsync(cancellationToken);

        var resposta = eventos
            .Where(e => !e.PrazoValidacaoExpirado(agoraUtc))
            .Select(e =>
        {
            var confirmadas = e.Inscricoes.Where(i => i.Status == EnumStatusInscricao.Confirmada).ToList();
            var minhaInscricao = confirmadas.FirstOrDefault(i => i.UsuarioId == usuarioId);

            return new EventoAulaResponse(
                e.Id,
                e.Titulo,
                e.Descricao,
                e.Local,
                e.DataHoraInicio,
                e.DataHoraFim,
                e.CapacidadeMaxima,
                confirmadas.Count,
                e.Status,
                e.ToleranciaMinutosAntes,
                e.ToleranciaMinutosDepois,
                e.Apresentador,
                UsuarioInscrito: minhaInscricao is not null,
                PresencaRegistrada: minhaInscricao?.RegistroPresenca is not null,
                DataHoraLimiteReabertura: e.DataHoraLimiteReabertura);
        }).ToList();

        return Ok(resposta);
    }

    [HttpGet("gerenciar")]
    [Authorize(Roles = "Administrador")]
    public async Task<ActionResult<IReadOnlyList<EventoAulaResponse>>> ListarTodos(
        [FromServices] IEventoAulaRepositorio eventoRepositorio,
        CancellationToken cancellationToken)
    {
        await eventoRepositorio.EncerrarExpiradosAsync(DateTime.UtcNow, cancellationToken);
        var eventos = await eventoRepositorio.ListarTodosAsync(cancellationToken);

        var resposta = eventos.Select(MapearEventoAdminResponse).ToList();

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

    [HttpPut("{eventoId:guid}")]
    [Authorize(Roles = "Administrador")]
    public async Task<ActionResult<EventoAulaResponse>> Atualizar(
        Guid eventoId,
        [FromBody] AtualizarEventoAulaRequest request,
        [FromServices] IEventoAulaRepositorio eventoRepositorio,
        [FromServices] IUnitOfWork unitOfWork,
        CancellationToken cancellationToken)
    {
        var evento = await eventoRepositorio.ObterComInscricoesAsync(eventoId, cancellationToken)
            ?? throw new RegraNegocioException("Evento não encontrado.");

        evento.AtualizarDados(
            request.Titulo,
            request.Descricao,
            request.Local,
            request.DataHoraInicio,
            request.DataHoraFim,
            request.ToleranciaMinutosAntes,
            request.ToleranciaMinutosDepois,
            request.CapacidadeMaxima,
            request.Apresentador);

        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);

        return Ok(MapearEventoAdminResponse(evento));
    }

    [HttpPut("{eventoId:guid}/visual-totem")]
    [Authorize(Roles = "Administrador")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<ActionResult<EventoAulaResponse>> AtualizarVisualTotem(
        Guid eventoId,
        [FromBody] AtualizarVisualTotemRequest request,
        [FromServices] IEventoAulaRepositorio eventoRepositorio,
        [FromServices] IUnitOfWork unitOfWork,
        CancellationToken cancellationToken)
    {
        var evento = await eventoRepositorio.ObterComInscricoesAsync(eventoId, cancellationToken)
            ?? throw new RegraNegocioException("Evento não encontrado.");

        evento.AtualizarVisualTotem(
            request.ImagemBase64,
            request.AjusteImagem,
            request.CorFundo,
            request.ModoOperacao,
            request.CooldownSegundos);

        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);

        return Ok(MapearEventoAdminResponse(evento));
    }

    [HttpPut("visual-totem/todos")]
    [Authorize(Roles = "Administrador")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<ActionResult<IReadOnlyList<EventoAulaResponse>>> AtualizarVisualTotemTodos(
        [FromBody] AtualizarVisualTotemRequest request,
        [FromServices] IEventoAulaRepositorio eventoRepositorio,
        [FromServices] IUnitOfWork unitOfWork,
        CancellationToken cancellationToken)
    {
        var eventos = await eventoRepositorio.ListarTodosAsync(cancellationToken);

        foreach (var evento in eventos)
        {
            evento.AtualizarVisualTotem(
                request.ImagemBase64,
                request.AjusteImagem,
                request.CorFundo,
                request.ModoOperacao,
                request.CooldownSegundos);
        }

        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);

        return Ok(eventos.Select(MapearEventoAdminResponse).ToList());
    }

    [HttpDelete("{eventoId:guid}")]
    [Authorize(Roles = "Administrador")]
    public async Task<IActionResult> Excluir(
        Guid eventoId,
        [FromServices] IEventoAulaRepositorio eventoRepositorio,
        [FromServices] IUnitOfWork unitOfWork,
        CancellationToken cancellationToken)
    {
        var evento = await eventoRepositorio.ObterPorIdAsync(eventoId, cancellationToken)
            ?? throw new RegraNegocioException("Evento não encontrado.");

        evento.ValidarExclusao();
        eventoRepositorio.Remover(evento);
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);
        return NoContent();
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

        evento.IniciarEvento(DateTime.UtcNow);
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

    [HttpPatch("{eventoId:guid}/reabrir")]
    [Authorize(Roles = "Administrador")]
    public async Task<IActionResult> Reabrir(
        Guid eventoId,
        [FromServices] IEventoAulaRepositorio eventoRepositorio,
        [FromServices] IUnitOfWork unitOfWork,
        CancellationToken cancellationToken)
    {
        var evento = await eventoRepositorio.ObterPorIdAsync(eventoId, cancellationToken)
            ?? throw new RegraNegocioException("Evento não encontrado.");

        evento.ReabrirEvento(DateTime.UtcNow);
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);
        return NoContent();
    }

    [HttpPatch("{eventoId:guid}/reabrir-temporariamente")]
    [Authorize(Roles = "Administrador")]
    public async Task<ActionResult<EventoAulaResponse>> ReabrirTemporariamente(
        Guid eventoId,
        [FromBody] ReabrirEventoTemporariamenteRequest request,
        [FromServices] IEventoAulaRepositorio eventoRepositorio,
        [FromServices] IUnitOfWork unitOfWork,
        CancellationToken cancellationToken)
    {
        var evento = await eventoRepositorio.ObterComInscricoesAsync(eventoId, cancellationToken)
            ?? throw new RegraNegocioException("Evento não encontrado.");

        evento.ReabrirPorTempoDeterminado(DateTime.UtcNow, request.MinutosAdicionais);
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);

        return Ok(MapearEventoAdminResponse(evento));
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

    [HttpDelete("{eventoId:guid}/inscrever")]
    public async Task<IActionResult> CancelarInscricao(
        Guid eventoId,
        [FromServices] CancelarInscricaoUseCase useCase,
        CancellationToken cancellationToken)
    {
        var usuarioId = User.ObterUsuarioId();
        await useCase.ExecutarAsync(eventoId, usuarioId, cancellationToken);
        return Ok(new { mensagem = "Inscrição desfeita com sucesso." });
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

        var lista = evento.Inscricoes
            .Where(i => i.Status == EnumStatusInscricao.Confirmada)
            .Select(i => new InscritoPresencaDto(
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

    [HttpGet("{eventoId:guid}/relatorio-pdf")]
    [Authorize(Roles = "Administrador")]
    public async Task<IActionResult> BaixarRelatorioPdf(
        Guid eventoId,
        [FromServices] IEventoAulaRepositorio eventoRepositorio,
        [FromServices] IGeradorRelatorioEventoPdf geradorRelatorioPdf,
        CancellationToken cancellationToken)
    {
        var evento = await eventoRepositorio.ObterComInscricoesAsync(eventoId, cancellationToken)
            ?? throw new RegraNegocioException("Evento não encontrado.");

        var pdfBytes = geradorRelatorioPdf.GerarRelatorioEvento(evento);
        var slug = GerarSlugArquivo(evento.Titulo);
        var nomeArquivo = $"relatorio-{slug}.pdf";

        return File(pdfBytes, "application/pdf", nomeArquivo);
    }

    private static EventoAulaResponse MapearEventoAdminResponse(Domain.Entities.EventoAula e) =>
        new(
            e.Id,
            e.Titulo,
            e.Descricao,
            e.Local,
            e.DataHoraInicio,
            e.DataHoraFim,
            e.CapacidadeMaxima,
            e.Inscricoes.Count(i => i.Status == EnumStatusInscricao.Confirmada),
            e.Status,
            e.ToleranciaMinutosAntes,
            e.ToleranciaMinutosDepois,
            e.Apresentador,
            DataHoraLimiteReabertura: e.DataHoraLimiteReabertura,
            TotemImagemBase64: e.TotemImagemBase64,
            TotemAjusteImagem: e.TotemAjusteImagem,
            TotemCorFundo: e.TotemCorFundo,
            TotemModoOperacao: e.TotemModoOperacao,
            TotemCooldownSegundos: e.TotemCooldownSegundos);

    private static string GerarSlugArquivo(string titulo)
    {
        var normalizado = titulo.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder();
        var anteriorHifen = false;

        foreach (var c in normalizado)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark)
                continue;

            if (char.IsLetterOrDigit(c))
            {
                sb.Append(char.ToLowerInvariant(c));
                anteriorHifen = false;
            }
            else if (!anteriorHifen && sb.Length > 0)
            {
                sb.Append('-');
                anteriorHifen = true;
            }
        }

        var resultado = sb.ToString().Trim('-');
        if (resultado.Length > 50)
            resultado = resultado[..50].Trim('-');

        return string.IsNullOrWhiteSpace(resultado) ? "evento" : resultado;
    }
}