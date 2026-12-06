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
    DateTime? DataHoraLimiteReabertura = null);

public record InscritoPresencaDto(
    Guid InscricaoId,
    Guid UsuarioId,
    string NomeCompleto,
    string Documento,
    bool Presente,
    DateTime? DataHoraCheckIn,
    string? MetodoCheckIn,
    decimal? NivelConfianca);