using Microsoft.AspNetCore.HttpOverrides;
using OlharPresente.Application.Security;

namespace OlharPresente.Api.Extensions;

public static class ProxyReversoExtensions
{
    public static IServiceCollection AdicionarConfiguracaoProxyReverso(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var proxiesCsv = configuration["ProxyReverso:ProxiesConfiaveisCsv"]
            ?? configuration["PROXY_PROXIES_CONFIAVEIS"];
        var redesCsv = configuration["ProxyReverso:RedesConfiaveisCsv"]
            ?? configuration["PROXY_REDES_CONFIAVEIS"];
        var forwardLimit = configuration.GetValue("ProxyReverso:ForwardLimit", 1);

        // Fail-fast caso algum IP ou CIDR configurado seja inválido
        var resolvida = ConfiguracaoProxyReverso.Resolver(proxiesCsv, redesCsv, forwardLimit);

        services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
            options.ForwardLimit = resolvida.ForwardLimit;

            foreach (var proxy in resolvida.ProxiesConfiaveis)
            {
                options.KnownProxies.Add(proxy);
            }

            foreach (var rede in resolvida.RedesConfiaveis)
            {
                options.KnownIPNetworks.Add(rede);
            }
        });

        return services;
    }
}
