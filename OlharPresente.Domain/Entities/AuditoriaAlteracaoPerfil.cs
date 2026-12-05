using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Domain.Entities;

/// <summary>
/// Trilha persistente e imutável de alterações de perfil de acesso (ex.: promoção a Administrador).
/// </summary>
public class AuditoriaAlteracaoPerfil
{
    public Guid Id { get; private set; }
    public Guid OperadorId { get; private set; }
    public Guid UsuarioAlvoId { get; private set; }
    public EnumPerfilUsuario PerfilAnterior { get; private set; }
    public EnumPerfilUsuario NovoPerfil { get; private set; }
    public DateTime OcorridoEmUtc { get; private set; }

    private AuditoriaAlteracaoPerfil() { }

    public AuditoriaAlteracaoPerfil(
        Guid operadorId,
        Guid usuarioAlvoId,
        EnumPerfilUsuario perfilAnterior,
        EnumPerfilUsuario novoPerfil,
        DateTime? ocorridoEmUtc = null)
    {
        if (operadorId == Guid.Empty)
            throw new RegraNegocioException("O identificador do operador é obrigatório para auditoria de perfil.");
        if (usuarioAlvoId == Guid.Empty)
            throw new RegraNegocioException("O identificador do usuário alvo é obrigatório para auditoria de perfil.");

        Id = Guid.NewGuid();
        OperadorId = operadorId;
        UsuarioAlvoId = usuarioAlvoId;
        PerfilAnterior = perfilAnterior;
        NovoPerfil = novoPerfil;
        OcorridoEmUtc = ocorridoEmUtc ?? DateTime.UtcNow;
    }
}
