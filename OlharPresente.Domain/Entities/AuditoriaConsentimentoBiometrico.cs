using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Domain.Entities;

/// <summary>
/// Trilha imutável de auditoria do ciclo de vida do consentimento biométrico (LGPD).
/// Nunca armazena imagens nem vetores faciais.
/// </summary>
public class AuditoriaConsentimentoBiometrico
{
    public const int TamanhoMaximoObservacao = 500;

    public Guid Id { get; private set; }
    public Guid UsuarioId { get; private set; }
    public EnumAcaoConsentimento Acao { get; private set; }
    public string VersaoTermo { get; private set; } = string.Empty;
    public string Finalidade { get; private set; } = string.Empty;
    public DateTime OcorridoEmUtc { get; private set; }
    public string? Observacao { get; private set; }

    private AuditoriaConsentimentoBiometrico() { }

    public AuditoriaConsentimentoBiometrico(
        Guid usuarioId,
        EnumAcaoConsentimento acao,
        string versaoTermo,
        string finalidade,
        string? observacao = null,
        DateTime? ocorridoEmUtc = null)
    {
        if (usuarioId == Guid.Empty)
            throw new RegraNegocioException("O identificador do usuário é obrigatório para auditoria de consentimento.");

        var versaoLimpa = versaoTermo?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(versaoLimpa) || versaoLimpa.Length > BiometriaFacial.TamanhoMaximoVersaoTermo)
            throw new RegraNegocioException("Versão do termo inválida para registro de auditoria.");

        var finalidadeLimpa = finalidade?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(finalidadeLimpa) || finalidadeLimpa.Length > BiometriaFacial.TamanhoMaximoFinalidade)
            throw new RegraNegocioException("Finalidade inválida para registro de auditoria.");

        var obsLimpa = string.IsNullOrWhiteSpace(observacao) ? null : observacao.Trim();
        if (obsLimpa is not null && obsLimpa.Length > TamanhoMaximoObservacao)
            obsLimpa = obsLimpa[..TamanhoMaximoObservacao];

        Id = Guid.NewGuid();
        UsuarioId = usuarioId;
        Acao = acao;
        VersaoTermo = versaoLimpa;
        Finalidade = finalidadeLimpa;
        OcorridoEmUtc = ocorridoEmUtc ?? DateTime.UtcNow;
        Observacao = obsLimpa;
    }
}
