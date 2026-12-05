using System.Net;

namespace OlharPresente.Application.Security;

public sealed record ConfiguracaoProxyReversoResolvida(
    IReadOnlyList<IPAddress> ProxiesConfiaveis,
    IReadOnlyList<IPNetwork> RedesConfiaveis,
    int ForwardLimit);

public static class ConfiguracaoProxyReverso
{
    public const string Secao = "ProxyReverso";

    public static ConfiguracaoProxyReversoResolvida Resolver(
        string? proxiesConfiaveisCsv,
        string? redesConfiaveisCsv,
        int forwardLimit = 1)
    {
        var proxies = new List<IPAddress>();
        foreach (var item in DividirCsv(proxiesConfiaveisCsv))
        {
            if (!IPAddress.TryParse(item, out var ip))
                throw new InvalidOperationException(
                    $"Endereço IP inválido em ProxyReverso:ProxiesConfiaveisCsv: '{item}'.");
            proxies.Add(ip);
        }

        var redes = new List<IPNetwork>();
        foreach (var item in DividirCsv(redesConfiaveisCsv))
        {
            if (!IPNetwork.TryParse(item, out var rede))
                throw new InvalidOperationException(
                    $"Rede CIDR inválida em ProxyReverso:RedesConfiaveisCsv: '{item}'. Use o formato IP/prefixo (ex.: 172.16.0.0/12).");
            redes.Add(rede);
        }

        return new ConfiguracaoProxyReversoResolvida(
            proxies,
            redes,
            Math.Max(1, forwardLimit));
    }

    private static IEnumerable<string> DividirCsv(string? csv)
    {
        if (string.IsNullOrWhiteSpace(csv))
            yield break;

        foreach (var parte in csv.Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (!string.IsNullOrWhiteSpace(parte))
                yield return parte;
        }
    }
}
