using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Domain.Entities;

public class BiometriaFacial
{
    public const string VersaoTermoPadrao = "1.0";
    public const string FinalidadePadrao =
        "Identificação biométrica por vetor facial (512 dimensões) exclusivamente para controle de presença nos eventos e aulas em que o titular estiver inscrito.";
    public const int DiasRetencaoPadrao = 365;
    public const int TamanhoMaximoVersaoTermo = 20;
    public const int TamanhoMaximoFinalidade = 300;

    public Guid Id { get; private set; }
    public Guid UsuarioId { get; private set; }
    public float[] VetorFacial { get; private set; } = [];
    public bool ConsentimentoLgpdAceito { get; private set; }
    public DateTime DataConsentimento { get; private set; }
    public string VersaoTermoConsentimento { get; private set; } = VersaoTermoPadrao;
    public string FinalidadeTratamento { get; private set; } = FinalidadePadrao;
    public DateTime DataExpiracaoRetencao { get; private set; }
    public DateTime AtualizadoEm { get; private set; }

    public Usuario? Usuario { get; private set; }

    private BiometriaFacial() { }

    public BiometriaFacial(
        Guid usuarioId,
        float[] vetorFacial,
        bool consentimentoLgpdAceito,
        string? versaoTermoConsentimento = null,
        string? finalidadeTratamento = null,
        DateTime? dataExpiracaoRetencaoUtc = null)
    {
        if (!consentimentoLgpdAceito)
            throw new RegraNegocioException("É obrigatório aceitar o termo de consentimento LGPD para cadastrar a biometria.");

        if (vetorFacial is null || vetorFacial.Length != 512)
            throw new RegraNegocioException("O vetor facial deve conter exatamente 512 dimensões.");

        var versao = ValidarVersaoTermo(versaoTermoConsentimento ?? VersaoTermoPadrao);
        var finalidade = ValidarFinalidade(finalidadeTratamento ?? FinalidadePadrao);

        var agora = DateTime.UtcNow;
        var expiracao = dataExpiracaoRetencaoUtc ?? agora.AddDays(DiasRetencaoPadrao);
        if (expiracao <= agora)
            throw new RegraNegocioException("A data de expiração de retenção biométrica deve ser futura.");

        Id = Guid.NewGuid();
        UsuarioId = usuarioId;
        VetorFacial = vetorFacial;
        ConsentimentoLgpdAceito = true;
        DataConsentimento = agora;
        VersaoTermoConsentimento = versao;
        FinalidadeTratamento = finalidade;
        DataExpiracaoRetencao = expiracao;
        AtualizadoEm = agora;
    }

    public void AtualizarVetor(
        float[] novoVetor,
        string? versaoTermoConsentimento = null,
        string? finalidadeTratamento = null,
        DateTime? novaDataExpiracaoRetencaoUtc = null)
    {
        if (novoVetor is null || novoVetor.Length != 512)
            throw new RegraNegocioException("O vetor facial deve conter exatamente 512 dimensões.");

        var agora = DateTime.UtcNow;
        var versao = ValidarVersaoTermo(versaoTermoConsentimento ?? VersaoTermoConsentimento);
        var finalidade = ValidarFinalidade(finalidadeTratamento ?? FinalidadeTratamento);
        var expiracao = novaDataExpiracaoRetencaoUtc ?? agora.AddDays(DiasRetencaoPadrao);

        if (expiracao <= agora)
            throw new RegraNegocioException("A data de expiração de retenção biométrica deve ser futura.");

        VetorFacial = novoVetor;
        VersaoTermoConsentimento = versao;
        FinalidadeTratamento = finalidade;
        DataConsentimento = agora;
        DataExpiracaoRetencao = expiracao;
        AtualizadoEm = agora;
    }

    public bool EstaExpirada(DateTime referenciaUtc) => DataExpiracaoRetencao <= referenciaUtc;

    private static string ValidarVersaoTermo(string versao)
    {
        var limpa = versao.Trim();
        if (string.IsNullOrWhiteSpace(limpa))
            throw new RegraNegocioException("A versão do termo de consentimento LGPD é obrigatória.");
        if (limpa.Length > TamanhoMaximoVersaoTermo)
            throw new RegraNegocioException($"A versão do termo de consentimento deve ter no máximo {TamanhoMaximoVersaoTermo} caracteres.");
        return limpa;
    }

    private static string ValidarFinalidade(string finalidade)
    {
        var limpa = finalidade.Trim();
        if (string.IsNullOrWhiteSpace(limpa))
            throw new RegraNegocioException("A finalidade do tratamento biométrico é obrigatória.");
        if (limpa.Length > TamanhoMaximoFinalidade)
            throw new RegraNegocioException($"A finalidade do tratamento deve ter no máximo {TamanhoMaximoFinalidade} caracteres.");
        return limpa;
    }
}
