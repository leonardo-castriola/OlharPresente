using OlharPresente.Application.Interfaces;
using OlharPresente.Infrastructure.Persistence.Context;
using OlharPresente.Infrastructure.Persistence.Seed;

namespace OlharPresente.Api.Extensions;

public static class DemoSeedExtensions
{
    public static async Task InicializarDadosDemoAsync(this WebApplication app)
    {
        var habilitado = app.Configuration.GetValue<bool>("DemoSeed:Habilitado");
        if (!habilitado)
            return;

        var logger = app.Services.GetRequiredService<ILoggerFactory>().CreateLogger("DemoSeed");

        if (!app.Environment.IsDevelopment())
        {
            logger.LogWarning(
                "DemoSeed:Habilitado está ativo fora do ambiente Development ({Ambiente}) e foi ignorado por segurança.",
                app.Environment.EnvironmentName);
            return;
        }

        var atualizarHorarios = app.Configuration.GetValue("DemoSeed:AtualizarHorariosNaInicializacao", true);

        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<OlharPresenteDbContext>();
        var criptografia = scope.ServiceProvider.GetRequiredService<IServicoCriptografiaSenha>();

        var resultado = await InicializadorDadosDemo.ExecutarAsync(db, criptografia, atualizarHorarios);

        logger.LogInformation(
            "Ambiente Demo pronto: Admin {EmailAdmin}, {TotalParticipantes} participantes ({NovosParticipantes} novos), {TotalEventos} eventos ({NovosEventos} novos), +{NovasInscricoes} inscrições e +{NovasPresencas} presenças.",
            InicializadorDadosDemo.EmailAdminDemo,
            resultado.TotalParticipantesDemo,
            resultado.ParticipantesCriados,
            resultado.TotalEventosDemo,
            resultado.EventosCriados,
            resultado.InscricoesCriadas,
            resultado.PresencasCriadas);
    }
}
