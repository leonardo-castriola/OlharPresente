using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Domain.Entities;

public class Usuario
{
    public Guid Id { get; private set; }
    public string NomeCompleto { get; private set; } = string.Empty;
    public string Email { get; private set; } = string.Empty;
    public string Documento { get; private set; } = string.Empty;
    public string SenhaHash { get; private set; } = string.Empty;
    public EnumPerfilUsuario Perfil { get; private set; }
    public bool Ativo { get; private set; }
    public DateTime CriadoEm { get; private set; }

    public BiometriaFacial? Biometria { get; private set; }

    private Usuario() { }

    public Usuario(
        string nomeCompleto,
        string email,
        string documento,
        string senhaHash,
        EnumPerfilUsuario perfil)
    {
        if (string.IsNullOrWhiteSpace(nomeCompleto))
            throw new RegraNegocioException("O nome completo é obrigatório.");

        if (string.IsNullOrWhiteSpace(email))
            throw new RegraNegocioException("O e-mail é obrigatório.");

        if (string.IsNullOrWhiteSpace(documento))
            throw new RegraNegocioException("O documento ou matrícula é obrigatório.");

        Id = Guid.NewGuid();
        NomeCompleto = nomeCompleto.Trim();
        Email = email.Trim().ToLowerInvariant();
        Documento = documento.Trim();
        SenhaHash = senhaHash;
        Perfil = perfil;
        Ativo = true;
        CriadoEm = DateTime.UtcNow;
    }

    public void AlterarPerfil(EnumPerfilUsuario novoPerfil)
    {
        if (!Enum.IsDefined(novoPerfil))
            throw new RegraNegocioException("Perfil de usuário inválido.");

        if (!Ativo && novoPerfil == EnumPerfilUsuario.Administrador)
            throw new RegraNegocioException("Não é possível promover um usuário inativo para Administrador.");

        Perfil = novoPerfil;
    }
}