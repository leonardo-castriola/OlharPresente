namespace OlharPresente.Application.DTOs;

public record CadastroBiometriaResponse(
    Guid UsuarioId,
    decimal ConfiancaDeteccao,
    DateTime AtualizadoEm,
    string Mensagem,
    string VersaoTermoConsentimento,
    DateTime DataExpiracaoRetencao);

public record TermoConsentimentoBiometriaResponse(
    string VersaoTermo,
    string FinalidadeTratamento,
    int DiasRetencao,
    string AvisoDescarteImagem,
    string AvisoRevogacao);
