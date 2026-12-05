using OlharPresente.Application.Security;

namespace OlharPresente.TestesUnitarios.Security;

public class ValidadorConfiguracaoSegurancaTests
{
    private const string ConnectionProducaoSegura =
        "Host=postgres;Port=5432;Database=olhar_presente_db;Username=olhar_admin;Password=S3nhaF0rt3!Aleat0ria#2026";

    private const string ChaveJwtProducaoSegura =
        "k9X!mP2$vL8@qR4#wN7^zB5&cT1*yH6%jD3+uF0=eG9-sA4";

    [Fact]
    public void Validar_EmProducaoComChavePadraoDoExemplo_DeveFalharNoStartup()
    {
        var ex = Assert.Throws<InvalidOperationException>(() =>
            ValidadorConfiguracaoSeguranca.Validar(
                ehDesenvolvimento: false,
                ConnectionProducaoSegura,
                "ChaveSuperSecretaDoProjetoOlharPresente2026ComMaisDe32Caracteres!",
                ["https://app.olharpresente.com"]));

        Assert.Contains("valor padrão/exemplo", ex.Message);
    }

    [Fact]
    public void Validar_EmProducaoComSenhaBancoPadrao_DeveFalharNoStartup()
    {
        var ex = Assert.Throws<InvalidOperationException>(() =>
            ValidadorConfiguracaoSeguranca.Validar(
                ehDesenvolvimento: false,
                "Host=postgres;Database=olhar_presente_db;Username=olhar_admin;Password=olhar_senha_segura",
                ChaveJwtProducaoSegura,
                ["https://app.olharpresente.com"]));

        Assert.Contains("senha padrão/insegura", ex.Message);
    }

    [Fact]
    public void Validar_EmProducaoSemOrigensCorsOuComCuringa_DeveFalharNoStartup()
    {
        Assert.Throws<InvalidOperationException>(() =>
            ValidadorConfiguracaoSeguranca.Validar(
                ehDesenvolvimento: false,
                ConnectionProducaoSegura,
                ChaveJwtProducaoSegura,
                []));

        Assert.Throws<InvalidOperationException>(() =>
            ValidadorConfiguracaoSeguranca.Validar(
                ehDesenvolvimento: false,
                ConnectionProducaoSegura,
                ChaveJwtProducaoSegura,
                ["*"]));
    }

    [Fact]
    public void Validar_ComChaveJwtCurtaMesmoEmDesenvolvimento_DeveFalharNoStartup()
    {
        var ex = Assert.Throws<InvalidOperationException>(() =>
            ValidadorConfiguracaoSeguranca.Validar(
                ehDesenvolvimento: true,
                ConnectionProducaoSegura,
                "curta-demais",
                ["http://localhost:4200"]));

        Assert.Contains("32 bytes", ex.Message);
    }

    [Fact]
    public void Validar_EmProducaoComSegredosFortesECorsValido_DevePassar()
    {
        var erro = Record.Exception(() =>
            ValidadorConfiguracaoSeguranca.Validar(
                ehDesenvolvimento: false,
                ConnectionProducaoSegura,
                ChaveJwtProducaoSegura,
                ["https://app.olharpresente.com"]));

        Assert.Null(erro);
    }

    [Fact]
    public void ResolverOrigensCors_DeveCombinarArrayECsvRemovendoBarrasEDuplicadas()
    {
        var origens = ValidadorConfiguracaoSeguranca.ResolverOrigensCors(
            ["https://app.exemplo.com/"],
            "https://app.exemplo.com, https://admin.exemplo.com/");

        Assert.Equal(2, origens.Length);
        Assert.Contains("https://app.exemplo.com", origens);
        Assert.Contains("https://admin.exemplo.com", origens);
    }
}
