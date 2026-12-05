using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using OlharPresente.Application.Interfaces;
using OlharPresente.Domain.Interfaces;
using OlharPresente.Infrastructure.ExternalServices;
using OlharPresente.Infrastructure.Persistence.Context;
using OlharPresente.Infrastructure.Persistence.Repositories;
using OlharPresente.Infrastructure.Reports;
using OlharPresente.Infrastructure.Security;

namespace OlharPresente.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AdicionarInfraestrutura(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("ConnectionString 'DefaultConnection' não encontrada.");

        // Habilita o suporte nativo do Npgsql para o tipo vector do pgvector
        var dataSourceBuilder = new NpgsqlDataSourceBuilder(connectionString);
        dataSourceBuilder.UseVector();
        var dataSource = dataSourceBuilder.Build();

        services.AddDbContext<OlharPresenteDbContext>(options =>
            options.UseNpgsql(dataSource, npgsql => npgsql.UseVector()));

        services.AddScoped<IUnitOfWork>(sp => sp.GetRequiredService<OlharPresenteDbContext>());
        services.AddScoped<IUsuarioRepositorio, UsuarioRepositorio>();
        services.AddScoped<IBiometriaFacialRepositorio, BiometriaFacialRepositorio>();
        services.AddScoped<IAuditoriaConsentimentoRepositorio, AuditoriaConsentimentoRepositorio>();
        services.AddScoped<IAuditoriaAlteracaoPerfilRepositorio, AuditoriaAlteracaoPerfilRepositorio>();
        services.AddScoped<IEventoAulaRepositorio, EventoAulaRepositorio>();
        services.AddScoped<IInscricaoRepositorio, InscricaoRepositorio>();
        services.AddScoped<IRegistroPresencaRepositorio, RegistroPresencaRepositorio>();

        services.AddScoped<IServicoCriptografiaSenha, ServicoCriptografiaSenha>();
        services.AddScoped<IServicoTokenJwt, ServicoTokenJwt>();
        services.AddScoped<IGeradorRelatorioEventoPdf, GeradorRelatorioEventoPdf>();

        var urlVisao = configuration["ServicosExternos:VisionServiceUrl"] ?? "http://localhost:8000";

        services.AddHttpClient<IServicoVisaoComputacional, ClienteVisaoComputacionalHttp>(client =>
        {
            client.BaseAddress = new Uri(urlVisao);
            client.Timeout = TimeSpan.FromSeconds(15);
        })
        .AddStandardResilienceHandler();

        return services;
    }
}