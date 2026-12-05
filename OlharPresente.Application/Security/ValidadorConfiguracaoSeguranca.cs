using System.Text;

namespace OlharPresente.Application.Security;

public static class ValidadorConfiguracaoSeguranca
{
    private static readonly string[] ChavesJwtInsegurasConhecidas =
    [
        "ChaveSuperSecretaDoProjetoOlharPresente2026ComMaisDe32Caracteres!",
        "ChaveDesenvolvimentoLocalOlharPresente2026NaoUsarEmProducao!",
        "sua-chave-secreta-com-pelo-menos-32-caracteres",
        "<GERAR"
    ];

    private static readonly string[] SenhasBancoInsegurasConhecidas =
    [
        "Password=olhar_senha_segura",
        "Password=postgres",
        "Password=admin",
        "Password=123456",
        "Password=<DEFINIR"
    ];

    public static void Validar(
        bool ehDesenvolvimento,
        string? connectionString,
        string? chaveJwt,
        IReadOnlyCollection<string> origensCors)
    {
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                "ConnectionStrings:DefaultConnection não está configurada.");
        }

        if (string.IsNullOrWhiteSpace(chaveJwt) || Encoding.UTF8.GetByteCount(chaveJwt) < 32)
        {
            throw new InvalidOperationException(
                "Jwt:ChaveSecreta deve ser configurada com pelo menos 32 bytes (256 bits).");
        }

        if (ehDesenvolvimento)
            return;

        if (ChavesJwtInsegurasConhecidas.Any(padrao =>
                chaveJwt.Contains(padrao, StringComparison.OrdinalIgnoreCase)))
        {
            throw new InvalidOperationException(
                "Jwt:ChaveSecreta está utilizando um valor padrão/exemplo proibido fora de Development. Gere uma chave aleatória forte via variável de ambiente.");
        }

        if (SenhasBancoInsegurasConhecidas.Any(padrao =>
                connectionString.Contains(padrao, StringComparison.OrdinalIgnoreCase)))
        {
            throw new InvalidOperationException(
                "ConnectionStrings:DefaultConnection contém uma senha padrão/insegura proibida fora de Development.");
        }

        if (origensCors.Count == 0)
        {
            throw new InvalidOperationException(
                "Cors:OrigensPermitidas deve definir ao menos uma origem autorizada fora de Development.");
        }

        if (origensCors.Any(o => o.Trim() == "*"))
        {
            throw new InvalidOperationException(
                "Cors:OrigensPermitidas não pode usar curinga '*' quando AllowCredentials está habilitado.");
        }
    }

    public static string[] ResolverOrigensCors(IEnumerable<string?>? origensArray, string? origensCsv)
    {
        var resultado = new List<string>();

        if (origensArray is not null)
        {
            resultado.AddRange(origensArray
                .Where(o => !string.IsNullOrWhiteSpace(o))
                .Select(o => o!.Trim().TrimEnd('/')));
        }

        if (!string.IsNullOrWhiteSpace(origensCsv))
        {
            var partes = origensCsv.Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            resultado.AddRange(partes.Select(p => p.TrimEnd('/')));
        }

        return resultado
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }
}
