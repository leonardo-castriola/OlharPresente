using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Domain.Entities;

public class BiometriaFacial
{
    public Guid Id { get; private set; }
    public Guid UsuarioId { get; private set; }
    public float[] VetorFacial { get; private set; } = [];
    public bool ConsentimentoLgpdAceito { get; private set; }
    public DateTime DataConsentimento { get; private set; }
    public DateTime AtualizadoEm { get; private set; }

    public Usuario? Usuario { get; private set; }

    private BiometriaFacial() { }

    public BiometriaFacial(Guid usuarioId, float[] vetorFacial, bool consentimentoLgpdAceito)
    {
        if (!consentimentoLgpdAceito)
            throw new RegraNegocioException("É obrigatório aceitar o termo de consentimento LGPD para cadastrar a biometria.");

        if (vetorFacial is null || vetorFacial.Length != 512)
            throw new RegraNegocioException("O vetor facial deve conter exatamente 512 dimensões.");

        Id = Guid.NewGuid();
        UsuarioId = usuarioId;
        VetorFacial = vetorFacial;
        ConsentimentoLgpdAceito = true;
        DataConsentimento = DateTime.UtcNow;
        AtualizadoEm = DateTime.UtcNow;
    }

    public void AtualizarVetor(float[] novoVetor)
    {
        if (novoVetor is null || novoVetor.Length != 512)
            throw new RegraNegocioException("O vetor facial deve conter exatamente 512 dimensões.");

        VetorFacial = novoVetor;
        AtualizadoEm = DateTime.UtcNow;
    }
}