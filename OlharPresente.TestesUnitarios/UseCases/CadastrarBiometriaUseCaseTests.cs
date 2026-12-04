using NSubstitute;
using OlharPresente.Application.Interfaces;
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
    private readonly IServicoVisaoComputacional _servicoVisao = Substitute.For<IServicoVisaoComputacional>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly CadastrarBiometriaUseCase _useCase;

    public CadastrarBiometriaUseCaseTests()
    {
        _useCase = new CadastrarBiometriaUseCase(
            _usuarioRepositorio,
            _biometriaRepositorio,
            _servicoVisao,
            _unitOfWork);
    }

    [Fact]
    public async Task ExecutarAsync_SemConsentimentoLgpd_DeveLancarRegraNegocioExceptionENaoChamarVisao()
    {
        // Arrange
        var usuarioId = Guid.NewGuid();
        using var stream = new MemoryStream([1, 2, 3]);

        // Act & Assert
        var excecao = await Assert.ThrowsAsync<RegraNegocioException>(() =>
            _useCase.ExecutarAsync(usuarioId, consentimentoLgpdAceito: false, stream, "selfie.jpg", "image/jpeg"));

        Assert.Contains("consentimento LGPD", excecao.Message);
        await _servicoVisao.DidNotReceiveWithAnyArgs()
            .ExtrairVetorFacialAsync(default!, default!, default!, default);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoVisaoDetectaDoisRostos_DeveLancarRegraNegocioException()
    {
        // Arrange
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

        // Act & Assert
        var excecao = await Assert.ThrowsAsync<RegraNegocioException>(() =>
            _useCase.ExecutarAsync(usuario.Id, true, stream, "foto.jpg", "image/jpeg"));

        Assert.Equal("Mais de um rosto detectado.", excecao.Message);
        await _unitOfWork.DidNotReceive().SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ExecutarAsync_PrimeiroCadastroValido_DeveAdicionarBiometriaESalvar()
    {
        // Arrange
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

        // Act
        var resultado = await _useCase.ExecutarAsync(usuario.Id, true, stream, "selfie.jpg", "image/jpeg");

        // Assert
        Assert.Equal(usuario.Id, resultado.UsuarioId);
        Assert.Equal(0.9850m, resultado.ConfiancaDeteccao);
        await _biometriaRepositorio.Received(1).AdicionarAsync(
            Arg.Is<BiometriaFacial>(b => b.UsuarioId == usuario.Id && b.VetorFacial.Length == 512),
            Arg.Any<CancellationToken>());
        await _unitOfWork.Received(1).SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ExecutarAsync_BiometriaJaExistente_DeveAtualizarVetorSemCriarNovoRegistro()
    {
        // Arrange
        var usuario = CriarUsuarioValido();
        var vetorAntigo = Enumerable.Repeat(0.01f, 512).ToArray();
        var vetorNovo = Enumerable.Repeat(0.09f, 512).ToArray();
        var biometriaExistente = new BiometriaFacial(usuario.Id, vetorAntigo, true);

        _usuarioRepositorio.ObterPorIdAsync(usuario.Id, Arg.Any<CancellationToken>()).Returns(usuario);
        _biometriaRepositorio.ObterPorUsuarioIdAsync(usuario.Id, Arg.Any<CancellationToken>()).Returns(biometriaExistente);

        _servicoVisao.ExtrairVetorFacialAsync(Arg.Any<Stream>(), Arg.Any<string>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(new ResultadoExtracaoVetor(true, 1, vetorNovo, 0.9910m, null));

        using var stream = new MemoryStream([1, 2, 3]);

        // Act
        await _useCase.ExecutarAsync(usuario.Id, true, stream, "nova_selfie.jpg", "image/jpeg");

        // Assert
        Assert.Equal(vetorNovo, biometriaExistente.VetorFacial);
        await _biometriaRepositorio.DidNotReceiveWithAnyArgs().AdicionarAsync(default!, default);
        await _unitOfWork.Received(1).SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }

    private static Usuario CriarUsuarioValido()
        => new("Leo Castriola", "leo@teste.com", "12345678900", "hash_senha", EnumPerfilUsuario.Participante);
}