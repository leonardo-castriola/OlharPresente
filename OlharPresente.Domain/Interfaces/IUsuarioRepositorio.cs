using OlharPresente.Domain.Entities;

namespace OlharPresente.Domain.Interfaces;

public interface IUsuarioRepositorio
{
    Task<Usuario?> ObterPorIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<Usuario?> ObterPorEmailAsync(string email, CancellationToken cancellationToken = default);
    Task<Usuario?> ObterPorDocumentoAsync(string documento, CancellationToken cancellationToken = default);
    Task<bool> ExisteAdministradorAsync(CancellationToken cancellationToken = default);
    Task AdicionarAsync(Usuario usuario, CancellationToken cancellationToken = default);
}