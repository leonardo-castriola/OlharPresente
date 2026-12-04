namespace OlharPresente.Application.DTOs;

public record CheckInFallbackManualRequest(
    string DocumentoParticipante);

public record CheckInResponse(
    bool PresencaConfirmada,
    bool JaEstavaRegistrado,
    Guid UsuarioId,
    string NomeParticipante,
    DateTime DataHoraCheckIn,
    string Metodo,
    decimal? NivelConfianca,
    string Mensagem);