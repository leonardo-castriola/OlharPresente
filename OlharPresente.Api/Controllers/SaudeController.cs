using System.Diagnostics;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace OlharPresente.Api.Controllers;

[ApiController]
[Route("api/saude")]
public class SaudeController : ControllerBase
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;

    public SaudeController(IHttpClientFactory httpClientFactory, IConfiguration configuration)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
    }

    /// <summary>
    /// Verifica a disponibilidade do microserviço de visão computacional (motor de IA),
    /// útil para indicar warm-up em ambientes gratuitos (ex.: Render.com).
    /// </summary>
    [HttpGet("ia")]
    [AllowAnonymous]
    public async Task<IActionResult> VerificarMotorIa(CancellationToken cancellationToken)
    {
        var urlBase = (
            _configuration["ServicosExternos:VisionServiceUrl"]
            ?? _configuration["VisaoComputacional:UrlBase"]
            ?? "http://localhost:8000"
        ).TrimEnd('/');
        var cronometro = Stopwatch.StartNew();

        try
        {
            using var client = _httpClientFactory.CreateClient();
            client.Timeout = TimeSpan.FromSeconds(25);

            using var resposta = await client.GetAsync($"{urlBase}/health", cancellationToken);
            cronometro.Stop();

            var pronto = resposta.IsSuccessStatusCode;
            return Ok(new
            {
                motorIaPronto = pronto,
                status = pronto ? "pronto" : "indisponivel",
                latenciaMs = cronometro.ElapsedMilliseconds
            });
        }
        catch
        {
            cronometro.Stop();
            return Ok(new
            {
                motorIaPronto = false,
                status = "indisponivel",
                latenciaMs = cronometro.ElapsedMilliseconds
            });
        }
    }
}
