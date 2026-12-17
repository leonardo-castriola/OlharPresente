using OlharPresente.Domain.Enums;

namespace OlharPresente.Application.DTOs;

public record CriarEventoAulaRequest(
    string Titulo,
    string Descricao,
    string Local,
    DateTime DataHoraInicio,
    DateTime DataHoraFim,
    int ToleranciaMinutosAntes,
    int ToleranciaMinutosDepois,
    int CapacidadeMaxima,
    string Apresentador = "");

public record AtualizarEventoAulaRequest(
    string Titulo,
    string Descricao,
    string Local,
    DateTime DataHoraInicio,
    DateTime DataHoraFim,
    int ToleranciaMinutosAntes,
    int ToleranciaMinutosDepois,
    int CapacidadeMaxima,
    string Apresentador = "");

public record ReabrirEventoTemporariamenteRequest(int MinutosAdicionais);

public record AtualizarVisualTotemRequest(
    string? ImagemBase64,
    string AjusteImagem = "cover",
    string CorFundo = "#0f172a",
    string ModoOperacao = "atendente",
    int CooldownSegundos = 4);

public record EventoAulaResponse(
    Guid Id,
    string Titulo,
    string Descricao,
    string Local,
    DateTime DataHoraInicio,
    DateTime DataHoraFim,
    int CapacidadeMaxima,
    int TotalInscritos,
    EnumStatusEvento Status,
    int ToleranciaMinutosAntes = 15,
    int ToleranciaMinutosDepois = 30,
    string Apresentador = "",
    bool UsuarioInscrito = false,
    bool PresencaRegistrada = false,
    DateTime? DataHoraLimiteReabertura = null,
    string? TotemImagemBase64 = null,
    string TotemAjusteImagem = "cover",
    string TotemCorFundo = "#0f172a",
    string TotemModoOperacao = "atendente",
    int TotemCooldownSegundos = 4);

public record InscritoPresencaDto(
    Guid InscricaoId,
    Guid UsuarioId,
    string NomeCompleto,
    string Documento,
    bool Presente,
    DateTime? DataHoraCheckIn,
    string? MetodoCheckIn,
    decimal? NivelConfianca);