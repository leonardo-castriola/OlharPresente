using NSubstitute;
using OlharPresente.Application.Interfaces;
using OlharPresente.Application.Security;
using OlharPresente.Application.UseCases.Biometria;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.TestesUnitarios.UseCases;

public class CadastrarBiometriaUseCaseTests
{
    private readonly IUsuarioRepositorio _usuarioRepositorio = Substitute.For<IUsuarioRepositorio>();
    private readonly IBiometriaFacialRepositorio _biometriaRepositorio = Substitute.For<IBiometriaFacialRepositorio>();
    private readonly IAuditoriaConsentimentoRepositorio _auditoriaRepositorio = Substitute.For<IAuditoriaConsentimentoRepositorio>();
    private readonly IServicoVisaoComputacional _servicoVisao = Substitute.For<IServicoVisaoComputacional>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly PoliticaRetencaoBiometriaOptions _politica = new()
    {
        DiasRetencao = 180,
        VersaoTermoAtual = "2.1",
        FinalidadePadrao = "Controle de presença em eventos acadêmicos."
    };
    private readonly CadastrarBiometriaUseCase _useCase;

    public CadastrarBiometriaUseCaseTests()
    {
        _useCase = new CadastrarBiometriaUseCase(
            _usuarioRepositorio,
            _biometriaRepositorio,
            _auditoriaRepositorio,
            _servicoVisao,
            _unitOfWork,
            _politica);
    }

    [Fact]
    public async Task ExecutarAsync_SemConsentimentoLgpd_DeveLancarRegraNegocioExceptionENaoChamarVisao()
    {
        var usuarioId = Guid.NewGuid();
        using var stream = new MemoryStream([1, 2, 3]);

        var excecao = await Assert.ThrowsAsync<RegraNegocioException>(() =>
            _useCase.ExecutarAsync(usuarioId, consentimentoLgpdAceito: false, stream, "selfie.jpg", "image/jpeg"));

        Assert.Contains("consentimento LGPD", excecao.Message);
        await _servicoVisao.DidNotReceiveWithAnyArgs()
            .ExtrairVetorFacialAsync(default!, default!, default!, default);
        await _auditoriaRepositorio.DidNotReceiveWithAnyArgs()
            .AdicionarAsync(default!, default);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoVisaoDetectaDoisRostos_DeveLancarRegraNegocioException()
    {
        var usuario = CriarUsuarioValido();
        _usuarioRepositorio.ObterPorIdAsync(usuario.Id, Arg.Any<CancellationToken>()).Returns(usuario);

        _servicoVisao.ExtrairVetorFacialAsync(Arg.Any<Stream>(), Arg.Any<string>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(new ResultadoExtracaoVetor(
                Sucesso: false,
                QuantidadeRostos: 2,
                Vetor: null,
                ConfiancaDeteccao: null,
                MensagemErro: "Mais de um rosto detectado."));

        using var stream = new MemoryStream([1, 2, 3]);

        var excecao = await Assert.ThrowsAsync<RegraNegocioException>(() =>
            _useCase.ExecutarAsync(usuario.Id, true, stream, "foto.jpg", "image/jpeg"));

        Assert.Equal("Mais de um rosto detectado.", excecao.Message);
        await _unitOfWork.DidNotReceive().SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
        await _auditoriaRepositorio.DidNotReceiveWithAnyArgs().AdicionarAsync(default!, default);
    }

    [Fact]
    public async Task ExecutarAsync_PrimeiroCadastroValido_DeveAdicionarBiometriaComGovernancaEAuditoriaConcedido()
    {
        var usuario = CriarUsuarioValido();
        var vetorSimulado = Enumerable.Repeat(0.05f, 512).ToArray();

        _usuarioRepositorio.ObterPorIdAsync(usuario.Id, Arg.Any<CancellationToken>()).Returns(usuario);
        _biometriaRepositorio.ObterPorUsuarioIdAsync(usuario.Id, Arg.Any<CancellationToken>()).Returns((BiometriaFacial?)null);

        _servicoVisao.ExtrairVetorFacialAsync(Arg.Any<Stream>(), Arg.Any<string>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(new ResultadoExtracaoVetor(
                Sucesso: true,
                QuantidadeRostos: 1,
                Vetor: vetorSimulado,
                ConfiancaDeteccao: 0.9850m,
                MensagemErro: null));

        using var stream = new MemoryStream([1, 2, 3]);

        var resultado = await _useCase.ExecutarAsync(usuario.Id, true, stream, "selfie.jpg", "image/jpeg");

        Assert.Equal(usuario.Id, resultado.UsuarioId);
        Assert.Equal(0.9850m, resultado.ConfiancaDeteccao);
        Assert.Equal("2.1", resultado.VersaoTermoConsentimento);
        Assert.True(resultado.DataExpiracaoRetencao > DateTime.UtcNow.AddDays(179));

        await _biometriaRepositorio.Received(1).AdicionarAsync(
            Arg.Is<BiometriaFacial>(b =>
                b.UsuarioId == usuario.Id &&
                b.VetorFacial.Length == 512 &&
                b.VersaoTermoConsentimento == "2.1" &&
                b.FinalidadeTratamento == _politica.FinalidadePadrao),
            Arg.Any<CancellationToken>());

        await _auditoriaRepositorio.Received(1).AdicionarAsync(
            Arg.Is<AuditoriaConsentimentoBiometrico>(a =>
                a.UsuarioId == usuario.Id &&
                a.Acao == EnumAcaoConsentimento.Concedido &&
                a.VersaoTermo == "2.1" &&
                a.Finalidade == _politica.FinalidadePadrao),
            Arg.Any<CancellationToken>());

        await _unitOfWork.Received(1).SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ExecutarAsync_BiometriaJaExistente_DeveAtualizarVetorERegistrarAuditoriaAtualizado()
    {
        var usuario = CriarUsuarioValido();
        var vetorAntigo = Enumerable.Repeat(0.01f, 512).ToArray();
        var vetorNovo = Enumerable.Repeat(0.09f, 512).ToArray();
        var biometriaExistente = new BiometriaFacial(usuario.Id, vetorAntigo, true, "1.0");

        _usuarioRepositorio.ObterPorIdAsync(usuario.Id, Arg.Any<CancellationToken>()).Returns(usuario);
        _biometriaRepositorio.ObterPorUsuarioIdAsync(usuario.Id, Arg.Any<CancellationToken>()).Returns(biometriaExistente);

        _servicoVisao.ExtrairVetorFacialAsync(Arg.Any<Stream>(), Arg.Any<string>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(new ResultadoExtracaoVetor(true, 1, vetorNovo, 0.9910m, null));

        using var stream = new MemoryStream([1, 2, 3]);

        var resultado = await _useCase.ExecutarAsync(usuario.Id, true, stream, "nova_selfie.jpg", "image/jpeg");

        Assert.Equal(vetorNovo, biometriaExistente.VetorFacial);
        Assert.Equal("2.1", biometriaExistente.VersaoTermoConsentimento);
        Assert.Equal("2.1", resultado.VersaoTermoConsentimento);

        await _biometriaRepositorio.DidNotReceiveWithAnyArgs().AdicionarAsync(default!, default);
        await _auditoriaRepositorio.Received(1).AdicionarAsync(
            Arg.Is<AuditoriaConsentimentoBiometrico>(a =>
                a.UsuarioId == usuario.Id &&
                a.Acao == EnumAcaoConsentimento.Atualizado &&
                a.VersaoTermo == "2.1"),
            Arg.Any<CancellationToken>());
        await _unitOfWork.Received(1).SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }

    private static Usuario CriarUsuarioValido()
        => new("Leo Castriola", "leo@teste.com", "12345678900", "hash_senha", EnumPerfilUsuario.Participante);
}
