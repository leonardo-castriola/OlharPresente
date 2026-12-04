using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace OlharPresente.Api.Hubs;

[Authorize(Roles = "Administrador")]
public class PresencaHub : Hub
{
    public async Task EntrarNoGrupoEvento(string eventoAulaId)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, $"evento-{eventoAulaId}");
    }

    public async Task SairDoGrupoEvento(string eventoAulaId)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"evento-{eventoAulaId}");
    }
}