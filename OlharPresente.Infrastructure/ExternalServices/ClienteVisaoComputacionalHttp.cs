using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using OlharPresente.Application.Interfaces;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Infrastructure.ExternalServices;

public class ClienteVisaoComputacionalHttp(HttpClient httpClient) : IServicoVisaoComputacional
{
    private sealed record PythonExtracaoResponse(
        [property: JsonPropertyName("sucesso")] bool Sucesso,
        [property: JsonPropertyName("quantidade_rostos")] int QuantidadeRostos,
        [property: JsonPropertyName("vetor")] float[]? Vetor,
        [property: JsonPropertyName("confianca_deteccao")] decimal? ConfiancaDeteccao,
        [property: JsonPropertyName("mensagem")] string? Mensagem);

    private sealed record PythonErroResponse(
        [property: JsonPropertyName("detail")] string? Detail);

    public async Task<ResultadoExtracaoVetor> ExtrairVetorFacialAsync(
        Stream fluxoImagem,
        string nomeArquivo,
        string contentType,
        CancellationToken cancellationToken = default)
    {
        try
        {
            using var conteudoMultipart = new MultipartFormDataContent();
            using var conteudoImagem = new StreamContent(fluxoImagem);
            conteudoImagem.Headers.ContentType = new MediaTypeHeaderValue(contentType);

            conteudoMultipart.Add(conteudoImagem, "imagem", nomeArquivo);

            using var resposta = await httpClient.PostAsync(
                "/api/v1/vetores/extrair",
                conteudoMultipart,
                cancellationToken);

            if (!resposta.IsSuccessStatusCode)
            {
                string? detalhe = null;
                try
                {
                    var erroJson = await resposta.Content.ReadFromJsonAsync<PythonErroResponse>(
                        cancellationToken: cancellationToken);
                    detalhe = erroJson?.Detail;
                }
                catch
                {
                    // Ignora falha de desserialização em respostas de erro não-JSON
                }

                return new ResultadoExtracaoVetor(
                    Sucesso: false,
                    QuantidadeRostos: 0,
                    Vetor: null,
                    ConfiancaDeteccao: null,
                    MensagemErro: !string.IsNullOrWhiteSpace(detalhe)
                        ? detalhe
                        : $"Falha ao comunicar com o serviço de reconhecimento facial (HTTP {(int)resposta.StatusCode}).");
            }

            var dados = await resposta.Content.ReadFromJsonAsync<PythonExtracaoResponse>(cancellationToken: cancellationToken);
            if (dados is null)
            {
                return new ResultadoExtracaoVetor(false, 0, null, null, "Resposta vazia do serviço de visão computacional.");
            }

            return new ResultadoExtracaoVetor(
                dados.Sucesso,
                dados.QuantidadeRostos,
                dados.Vetor,
                dados.ConfiancaDeteccao,
                dados.Mensagem);
        }
        catch (TaskCanceledException)
        {
            throw new RegraNegocioException("O serviço de reconhecimento facial demorou para responder. Utilize o check-in manual.");
        }
        catch (HttpRequestException)
        {
            throw new RegraNegocioException("O serviço de reconhecimento facial está indisponível no momento. Utilize o check-in manual.");
        }
    }
}