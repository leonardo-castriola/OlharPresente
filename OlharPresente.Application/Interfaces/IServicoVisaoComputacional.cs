namespace OlharPresente.Application.Interfaces;

public record ResultadoExtracaoVetor(
    bool Sucesso,
    int QuantidadeRostos,
    float[]? Vetor,
    decimal? ConfiancaDeteccao,
    string? MensagemErro);

public interface IServicoVisaoComputacional
{
    Task<ResultadoExtracaoVetor> ExtrairVetorFacialAsync(
        Stream fluxoImagem,
        string nomeArquivo,
        string contentType,
        CancellationToken cancellationToken = default);
}