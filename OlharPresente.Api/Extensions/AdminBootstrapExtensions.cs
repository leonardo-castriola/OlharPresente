using OlharPresente.Application.Interfaces;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Api.Extensions;

public static class AdminBootstrapExtensions
{
    public static async Task InicializarAdministradorInicialAsync(this WebApplication app)
    {
        var config = app.Configuration.GetSection("AdminInicial");
        var email = config["Email"]?.Trim();
        var senha = config["Senha"];
        var nomeCompleto = config["NomeCompleto"]?.Trim();
        var documento = config["Documento"]?.Trim();

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(senha))
            return;

        if (senha.Length < 6)
            throw new InvalidOperationException("AdminInicial:Senha deve conter no mínimo 6 caracteres.");

        using var scope = app.Services.CreateScope();
        var usuarioRepositorio = scope.ServiceProvider.GetRequiredService<IUsuarioRepositorio>();
        var criptografia = scope.ServiceProvider.GetRequiredService<IServicoCriptografiaSenha>();
        var unitOfWork = scope.ServiceProvider.GetRequiredService<IUnitOfWork>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>()
            .CreateLogger("AdminBootstrap");

        if (await usuarioRepositorio.ExisteAdministradorAsync())
            return;

        var existente = await usuarioRepositorio.ObterPorEmailAsync(email);
        if (existente is not null)
        {
            existente.AlterarPerfil(EnumPerfilUsuario.Administrador);
            await unitOfWork.SalvarAlteracoesAsync();
            logger.LogInformation(
                "Bootstrap administrativo: usuário existente {Email} promovido a Administrador.",
                existente.Email);
            return;
        }

        var admin = new Usuario(
            string.IsNullOrWhiteSpace(nomeCompleto) ? "Administrador Inicial" : nomeCompleto,
            email,
            string.IsNullOrWhiteSpace(documento) ? "ADMIN-0001" : documento,
            criptografia.GerarHash(senha),
            EnumPerfilUsuario.Administrador);

        await usuarioRepositorio.AdicionarAsync(admin);
        await unitOfWork.SalvarAlteracoesAsync();

        logger.LogInformation(
            "Bootstrap administrativo: conta inicial {Email} criada como Administrador.",
            admin.Email);
    }
}
