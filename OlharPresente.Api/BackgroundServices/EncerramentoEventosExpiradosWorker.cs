using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Api.BackgroundServices;

public sealed class EncerramentoEventosExpiradosWorker(
    IServiceScopeFactory scopeFactory,
    ILogger<EncerramentoEventosExpiradosWorker> logger) : BackgroundService
{
    private static readonly TimeSpan IntervaloVerificacao = TimeSpan.FromSeconds(30);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            await EncerrarEventosExpiradosAsync(stoppingToken);
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            return;
        }

        using var timer = new PeriodicTimer(IntervaloVerificacao);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await EncerrarEventosExpiradosAsync(stoppingToken);
        }
    }

    private async Task EncerrarEventosExpiradosAsync(CancellationToken cancellationToken)
    {
        try
        {
            using var scope = scopeFactory.CreateScope();
            var eventoRepositorio = scope.ServiceProvider.GetRequiredService<IEventoAulaRepositorio>();
            var encerrados = await eventoRepositorio.EncerrarExpiradosAsync(DateTime.UtcNow, cancellationToken);

            if (encerrados > 0)
            {
                logger.LogInformation(
                    "Encerramento automático: {Quantidade} evento(s) com prazo de tolerância expirado foram encerrados.",
                    encerrados);
            }
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            // Encerramento gracioso da aplicação
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Erro ao executar o encerramento automático de eventos expirados.");
        }
    }
}
