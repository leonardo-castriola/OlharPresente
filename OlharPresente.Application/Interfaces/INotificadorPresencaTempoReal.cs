namespace OlharPresente.Application.Interfaces;

public record NotificacaoCheckInDto(
    Guid EventoAulaId,
    Guid UsuarioId,
    string NomeParticipante,
    string Documento,
    DateTime DataHoraCheckIn,
    string Metodo,
    decimal? NivelConfianca);

public interface INotificadorPresencaTempoReal
{
    Task NotificarNovoCheckInAsync(NotificacaoCheckInDto notificacao, CancellationToken cancellationToken = default);
}