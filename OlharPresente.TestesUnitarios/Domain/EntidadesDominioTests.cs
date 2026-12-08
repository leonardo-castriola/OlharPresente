using System.Reflection;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.TestesUnitarios.Domain;

public class EntidadesDominioTests
{
    [Fact]
    public void Usuario_DeveNormalizarEmailTrimCamposEValidarInvariantes()
    {
        var usuario = new Usuario("  João Silva  ", "  JOAO@Exemplo.COM ", " 12345 ", "hash", EnumPerfilUsuario.Participante);

        Assert.Equal("João Silva", usuario.NomeCompleto);
        Assert.Equal("joao@exemplo.com", usuario.Email);
        Assert.Equal("12345", usuario.Documento);
        Assert.True(usuario.Ativo);

        Assert.Throws<RegraNegocioException>(() => new Usuario("", "a@b.com", "123", "hash", EnumPerfilUsuario.Participante));
        Assert.Throws<RegraNegocioException>(() => new Usuario("Ana", "", "123", "hash", EnumPerfilUsuario.Participante));
        Assert.Throws<RegraNegocioException>(() => new Usuario("Ana", "a@b.com", "", "hash", EnumPerfilUsuario.Participante));
        Assert.Throws<RegraNegocioException>(() => usuario.AlterarPerfil((EnumPerfilUsuario)999));

        typeof(Usuario).GetProperty(nameof(Usuario.Ativo), BindingFlags.Instance | BindingFlags.Public)!
            .SetValue(usuario, false);
        Assert.Throws<RegraNegocioException>(() => usuario.AlterarPerfil(EnumPerfilUsuario.Administrador));
    }

    [Fact]
    public void BiometriaFacial_DeveValidarConsentimentoDimensaoVetorRetencaoEAtualizacao()
    {
        var vetorValido = Enumerable.Repeat(0.05f, 512).ToArray();
        var usuarioId = Guid.NewGuid();

        Assert.Throws<RegraNegocioException>(() => new BiometriaFacial(usuarioId, vetorValido, consentimentoLgpdAceito: false));
        Assert.Throws<RegraNegocioException>(() => new BiometriaFacial(usuarioId, new float[128], consentimentoLgpdAceito: true));
        Assert.Throws<RegraNegocioException>(() => new BiometriaFacial(usuarioId, vetorValido, true, dataExpiracaoRetencaoUtc: DateTime.UtcNow.AddMinutes(-1)));
        Assert.Throws<RegraNegocioException>(() => new BiometriaFacial(usuarioId, vetorValido, true, versaoTermoConsentimento: "   "));
        Assert.Throws<RegraNegocioException>(() => new BiometriaFacial(usuarioId, vetorValido, true, versaoTermoConsentimento: new string('1', 21)));
        Assert.Throws<RegraNegocioException>(() => new BiometriaFacial(usuarioId, vetorValido, true, finalidadeTratamento: "  "));

        var expiracao = DateTime.UtcNow.AddDays(30);
        var bio = new BiometriaFacial(usuarioId, vetorValido, true, "2.0", "Controle de presença", expiracao);
        Assert.False(bio.EstaExpirada(DateTime.UtcNow));
        Assert.True(bio.EstaExpirada(expiracao.AddSeconds(1)));

        Assert.Throws<RegraNegocioException>(() => bio.AtualizarVetor(new float[10]));
        Assert.Throws<RegraNegocioException>(() => bio.AtualizarVetor(vetorValido, novaDataExpiracaoRetencaoUtc: DateTime.UtcNow.AddSeconds(-5)));

        var novoVetor = Enumerable.Repeat(0.09f, 512).ToArray();
        bio.AtualizarVetor(novoVetor, "2.1", "Finalidade atualizada", DateTime.UtcNow.AddDays(60));
        Assert.Equal("2.1", bio.VersaoTermoConsentimento);
        Assert.Equal("Finalidade atualizada", bio.FinalidadeTratamento);
        Assert.Equal(novoVetor, bio.VetorFacial);
    }

    [Fact]
    public void Inscricao_DeveCancelarReativarEBloquearCancelamentoComPresencaRegistrada()
    {
        var inscricao = new Inscricao(Guid.NewGuid(), Guid.NewGuid());
        Assert.Equal(EnumStatusInscricao.Confirmada, inscricao.Status);

        inscricao.Cancelar();
        Assert.Equal(EnumStatusInscricao.Cancelada, inscricao.Status);

        inscricao.Reativar();
        Assert.Equal(EnumStatusInscricao.Confirmada, inscricao.Status);

        var presenca = RegistroPresenca.CriarPorReconhecimentoFacial(inscricao.Id, 0.92m);
        typeof(Inscricao).GetProperty(nameof(Inscricao.RegistroPresenca), BindingFlags.Instance | BindingFlags.Public)!
            .SetValue(inscricao, presenca);

        var ex = Assert.Throws<RegraNegocioException>(() => inscricao.Cancelar());
        Assert.Contains("presença registrada", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void RegistroPresenca_DeveValidarConfiancaEOperadorFallback()
    {
        var inscricaoId = Guid.NewGuid();
        var operadorId = Guid.NewGuid();

        Assert.Throws<RegraNegocioException>(() => RegistroPresenca.CriarPorReconhecimentoFacial(inscricaoId, -0.01m));
        Assert.Throws<RegraNegocioException>(() => RegistroPresenca.CriarPorReconhecimentoFacial(inscricaoId, 1.01m));
        Assert.Throws<RegraNegocioException>(() => RegistroPresenca.CriarPorFallbackManual(inscricaoId, Guid.Empty));

        var horarioPersonalizado = new DateTime(2026, 12, 8, 12, 30, 0, DateTimeKind.Utc);
        var facial = RegistroPresenca.CriarPorReconhecimentoFacial(inscricaoId, 0.88m, horarioPersonalizado);
        Assert.Equal(EnumMetodoCheckIn.ReconhecimentoFacial, facial.Metodo);
        Assert.Equal(0.88m, facial.NivelConfianca);
        Assert.Equal(horarioPersonalizado, facial.DataHoraCheckIn);
        Assert.Null(facial.OperadorFallbackId);

        var manual = RegistroPresenca.CriarPorFallbackManual(inscricaoId, operadorId, horarioPersonalizado);
        Assert.Equal(EnumMetodoCheckIn.ManualFallback, manual.Metodo);
        Assert.Equal(operadorId, manual.OperadorFallbackId);
        Assert.Equal(horarioPersonalizado, manual.DataHoraCheckIn);
        Assert.Null(manual.NivelConfianca);
    }
}
