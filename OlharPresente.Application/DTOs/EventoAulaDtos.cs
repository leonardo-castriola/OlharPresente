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
    int CapacidadeMaxima);

public record EventoAulaResponse(
    Guid Id,
    string Titulo,
    string Descricao,
    string Local,
    DateTime DataHoraInicio,
    DateTime DataHoraFim,
    int CapacidadeMaxima,
    int TotalInscritos,
    EnumStatusEvento Status);

public record InscritoPresencaDto(
    Guid InscricaoId,
    Guid UsuarioId,
    string NomeCompleto,
    string Documento,
    bool Presente,
    DateTime? DataHoraCheckIn,
    string? MetodoCheckIn,
    decimal? NivelConfianca);