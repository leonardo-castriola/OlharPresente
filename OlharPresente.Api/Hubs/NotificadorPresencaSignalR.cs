using Microsoft.AspNetCore.SignalR;
using OlharPresente.Application.Interfaces;

namespace OlharPresente.Api.Hubs;

public class NotificadorPresencaSignalR(IHubContext<PresencaHub> hubContext) : INotificadorPresencaTempoReal
{
    public async Task NotificarNovoCheckInAsync(
        NotificacaoCheckInDto notificacao,
        CancellationToken cancellationToken = default)
    {
        await hubContext.Clients
            .Group($"evento-{notificacao.EventoAulaId}")
            .SendAsync("ReceberNovoCheckIn", notificacao, cancellationToken);
    }
}