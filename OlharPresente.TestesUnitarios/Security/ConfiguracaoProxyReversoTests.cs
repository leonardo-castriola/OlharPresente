using System.Net;
using OlharPresente.Application.Security;

namespace OlharPresente.TestesUnitarios.Security;

public class ConfiguracaoProxyReversoTests
{
    [Fact]
    public void Resolver_QuandoVazio_DeveRetornarListasVaziasEForwardLimitPadrao()
    {
        var resultado = ConfiguracaoProxyReverso.Resolver(null, "");

        Assert.Empty(resultado.ProxiesConfiaveis);
        Assert.Empty(resultado.RedesConfiaveis);
        Assert.Equal(1, resultado.ForwardLimit);
    }

    [Fact]
    public void Resolver_ComIpsERedesCidrValidos_DeveConverterCorretamente()
    {
        var resultado = ConfiguracaoProxyReverso.Resolver(
            "127.0.0.1, 10.0.0.5",
            "172.16.0.0/12;192.168.0.0/16",
            forwardLimit: 2);

        Assert.Equal(2, resultado.ProxiesConfiaveis.Count);
        Assert.Contains(IPAddress.Parse("10.0.0.5"), resultado.ProxiesConfiaveis);
        Assert.Equal(2, resultado.RedesConfiaveis.Count);
        Assert.Contains(IPNetwork.Parse("172.16.0.0/12"), resultado.RedesConfiaveis);
        Assert.Equal(2, resultado.ForwardLimit);
    }

    [Fact]
    public void Resolver_ComIpInvalido_DeveFalharFailFast()
    {
        var erro = Assert.Throws<InvalidOperationException>(() =>
            ConfiguracaoProxyReverso.Resolver("ip-invalido", null));

        Assert.Contains("Endereço IP inválido", erro.Message);
    }

    [Fact]
    public void Resolver_ComCidrInvalido_DeveFalharFailFast()
    {
        var erro = Assert.Throws<InvalidOperationException>(() =>
            ConfiguracaoProxyReverso.Resolver(null, "172.16.0.0/99"));

        Assert.Contains("Rede CIDR inválida", erro.Message);
    }
}
