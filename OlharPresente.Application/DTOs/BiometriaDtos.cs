namespace OlharPresente.Application.DTOs;

public record CadastroBiometriaResponse(
    Guid UsuarioId,
    decimal ConfiancaDeteccao,
    DateTime AtualizadoEm,
    string Mensagem);