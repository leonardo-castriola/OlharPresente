using OlharPresente.Application.Security;
using OlharPresente.Application.UseCases.Biometria;

namespace OlharPresente.Api.BackgroundServices;

public sealed class LimpezaBiometriaExpiradaWorker(
    IServiceScopeFactory scopeFactory,
    PoliticaRetencaoBiometriaOptions politica,
    ILogger<LimpezaBiometriaExpiradaWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var intervalo = TimeSpan.FromMinutes(Math.Max(1, politica.IntervaloLimpezaMinutos));

        // Executa uma varredura inicial após breve atraso de boot e depois periodicamente
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(15), stoppingToken);
            await ExecutarLimpezaAsync(stoppingToken);
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            return;
        }

        using var timer = new PeriodicTimer(intervalo);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await ExecutarLimpezaAsync(stoppingToken);
        }
    }

    private async Task ExecutarLimpezaAsync(CancellationToken cancellationToken)
    {
        try
        {
            using var scope = scopeFactory.CreateScope();
            var useCase = scope.ServiceProvider.GetRequiredService<DescartarBiometriasExpiradasUseCase>();
            var removidos = await useCase.ExecutarAsync(cancellationToken: cancellationToken);

            if (removidos > 0)
            {
                logger.LogInformation(
                    "LGPD: {Quantidade} vetor(es) biométrico(s) expirado(s) descartado(s) automaticamente e registrados na trilha de auditoria.",
                    removidos);
            }
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            // Encerramento gracioso da aplicação
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Erro ao executar a rotina de descarte automático de biometrias expiradas.");
        }
    }
}
