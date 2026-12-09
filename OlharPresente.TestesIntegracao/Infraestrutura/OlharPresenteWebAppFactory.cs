using System.Collections.Concurrent;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using OlharPresente.Api.BackgroundServices;
using OlharPresente.Application.Interfaces;

namespace OlharPresente.TestesIntegracao.Infraestrutura;

public sealed class ServicoVisaoStub : IServicoVisaoComputacional
{
    public float[] VetorAtual { get; set; } = CriarVetorUnitario(indicePrincipal: 0);

    public Task<ResultadoExtracaoVetor> ExtrairVetorFacialAsync(
        Stream fluxoImagem,
        string nomeArquivo,
        string contentType,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(new ResultadoExtracaoVetor(
            Sucesso: true,
            QuantidadeRostos: 1,
            Vetor: (float[])VetorAtual.Clone(),
            ConfiancaDeteccao: 0.99m,
            MensagemErro: null));
    }

    public static float[] CriarVetorUnitario(int indicePrincipal)
    {
        var vetor = new float[512];
        vetor[indicePrincipal % 512] = 1.0f;
        return vetor;
    }
}

public sealed class NotificadorPresencaSpy : INotificadorPresencaTempoReal
{
    private readonly ConcurrentBag<NotificacaoCheckInDto> _notificacoes = [];

    public IReadOnlyCollection<NotificacaoCheckInDto> Notificacoes => _notificacoes;

    public Task NotificarNovoCheckInAsync(NotificacaoCheckInDto notificacao, CancellationToken cancellationToken = default)
    {
        _notificacoes.Add(notificacao);
        return Task.CompletedTask;
    }

    public int ContarPorEventoEUsuario(Guid eventoId, Guid usuarioId)
        => _notificacoes.Count(n => n.EventoAulaId == eventoId && n.UsuarioId == usuarioId);
}

public sealed class OlharPresenteWebAppFactory : WebApplicationFactory<Program>
{
    public ServicoVisaoStub ServicoVisao { get; } = new();
    public NotificadorPresencaSpy Notificador { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");

        var connectionString = Environment.GetEnvironmentVariable("OLHAR_TEST_CONNECTION_STRING")
            ?? "Host=localhost;Port=5432;Database=olhar_presente_db;Username=olhar_admin;Password=olhar_senha_segura";

        builder.UseSetting("ConnectionStrings:DefaultConnection", connectionString);
        builder.UseSetting("Jwt:ChaveSecreta", "ChaveTestesIntegracaoOlharPresente2026SeguraComMaisDe32Bytes!");
        builder.UseSetting("Jwt:Emissor", "OlharPresente.Api");
        builder.UseSetting("Jwt:Audiencia", "OlharPresente.Web");
        builder.UseSetting("Cors:OrigensPermitidasCsv", "http://localhost:4200");
        builder.UseSetting("Database:AplicarMigrationsNoStartup", "true");
        builder.UseSetting("DemoSeed:Habilitado", "false");
        builder.UseSetting("CadastroAdministrador:CodigoAutorizacao", "CODIGO-ADMIN-TESTE-IT");
        builder.UseSetting("RateLimiting:BiometriaUpload:PermitLimit", "100");
        builder.UseSetting("RateLimiting:CheckInFacial:PermitLimit", "200");

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<IServicoVisaoComputacional>();
            services.AddSingleton<IServicoVisaoComputacional>(ServicoVisao);

            services.RemoveAll<INotificadorPresencaTempoReal>();
            services.AddSingleton<INotificadorPresencaTempoReal>(Notificador);

            // Evita interferência de timer de limpeza em segundo plano durante testes de integração
            var workerDescriptor = services.FirstOrDefault(d =>
                d.ServiceType == typeof(IHostedService) &&
                d.ImplementationType == typeof(LimpezaBiometriaExpiradaWorker));
            if (workerDescriptor is not null)
            {
                services.Remove(workerDescriptor);
            }
        });
    }
}
