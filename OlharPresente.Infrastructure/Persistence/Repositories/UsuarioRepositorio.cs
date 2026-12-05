using Microsoft.EntityFrameworkCore;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Interfaces;
using OlharPresente.Infrastructure.Persistence.Context;

namespace OlharPresente.Infrastructure.Persistence.Repositories;

public class UsuarioRepositorio(OlharPresenteDbContext context) : IUsuarioRepositorio
{
    public async Task<Usuario?> ObterPorIdAsync(Guid id, CancellationToken cancellationToken = default)
        => await context.Usuarios.Include(u => u.Biometria).FirstOrDefaultAsync(u => u.Id == id, cancellationToken);

    public async Task<Usuario?> ObterPorEmailAsync(string email, CancellationToken cancellationToken = default)
        => await context.Usuarios.FirstOrDefaultAsync(u => u.Email == email.ToLowerInvariant(), cancellationToken);

    public async Task<Usuario?> ObterPorDocumentoAsync(string documento, CancellationToken cancellationToken = default)
        => await context.Usuarios.FirstOrDefaultAsync(u => u.Documento == documento, cancellationToken);

    public async Task<bool> ExisteAdministradorAsync(CancellationToken cancellationToken = default)
        => await context.Usuarios.AnyAsync(
            u => u.Perfil == EnumPerfilUsuario.Administrador && u.Ativo,
            cancellationToken);

    public async Task AdicionarAsync(Usuario usuario, CancellationToken cancellationToken = default)
        => await context.Usuarios.AddAsync(usuario, cancellationToken);
}