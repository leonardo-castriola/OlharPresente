using System.Net;
using System.Text.Json;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Api.Middlewares;

public class TratamentoExcecoesMiddleware(
    RequestDelegate next,
    ILogger<TratamentoExcecoesMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (PayloadMuitoGrandeException ex)
        {
            logger.LogWarning("Payload excedeu o limite permitido: {Mensagem}", ex.Message);
            await EscreverRespostaErroAsync(context, HttpStatusCode.RequestEntityTooLarge, ex.Message);
        }
        catch (BadHttpRequestException ex) when (ex.StatusCode == StatusCodes.Status413PayloadTooLarge)
        {
            logger.LogWarning("Requisição rejeitada por exceder limite de tamanho HTTP: {Mensagem}", ex.Message);
            await EscreverRespostaErroAsync(
                context,
                HttpStatusCode.RequestEntityTooLarge,
                "A imagem enviada excede o tamanho máximo permitido de 5 MB.");
        }
        catch (ConflitoUnicidadeException ex)
        {
            logger.LogWarning("Conflito de unicidade ({Restricao}): {Mensagem}", ex.NomeRestricao, ex.Message);
            await EscreverRespostaErroAsync(context, HttpStatusCode.Conflict, ex.Message);
        }
        catch (RegraNegocioException ex)
        {
            logger.LogWarning("Violação de regra de negócio: {Mensagem}", ex.Message);
            await EscreverRespostaErroAsync(context, HttpStatusCode.UnprocessableEntity, ex.Message);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Erro interno inesperado ao processar a requisição.");
            await EscreverRespostaErroAsync(
                context,
                HttpStatusCode.InternalServerError,
                "Ocorreu um erro interno no servidor. Tente novamente mais tarde.");
        }
    }

    private static async Task EscreverRespostaErroAsync(
        HttpContext context,
        HttpStatusCode statusCode,
        string mensagem)
    {
        context.Response.ContentType = "application/json";
        context.Response.StatusCode = (int)statusCode;

        var payload = JsonSerializer.Serialize(new
        {
            sucesso = false,
            erro = mensagem,
            timestamp = DateTime.UtcNow
        });

        await context.Response.WriteAsync(payload);
    }
}