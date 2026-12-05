using NSubstitute;
using OlharPresente.Application.UseCases.Biometria;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.TestesUnitarios.UseCases;

public class RevogarBiometriaUseCaseTests
{
    private readonly IBiometriaFacialRepositorio _biometriaRepositorio = Substitute.For<IBiometriaFacialRepositorio>();
    private readonly IAuditoriaConsentimentoRepositorio _auditoriaRepositorio = Substitute.For<IAuditoriaConsentimentoRepositorio>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly RevogarBiometriaUseCase _useCase;

    public RevogarBiometriaUseCaseTests()
    {
        _useCase = new RevogarBiometriaUseCase(
            _biometriaRepositorio,
            _auditoriaRepositorio,
            _unitOfWork);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoBiometriaExiste_DeveRemoverVetorEPreservarAuditoriaDeRevogacao()
    {
        var usuarioId = Guid.NewGuid();
        var vetor = Enumerable.Repeat(0.02f, 512).ToArray();
        var biometria = new BiometriaFacial(
            usuarioId,
            vetor,
            consentimentoLgpdAceito: true,
            versaoTermoConsentimento: "1.2",
            finalidadeTratamento: "Finalidade institucional.");

        _biometriaRepositorio.ObterPorUsuarioIdAsync(usuarioId, Arg.Any<CancellationToken>()).Returns(biometria);

        await _useCase.ExecutarAsync(usuarioId);

        _biometriaRepositorio.Received(1).Remover(biometria);
        await _auditoriaRepositorio.Received(1).AdicionarAsync(
            Arg.Is<AuditoriaConsentimentoBiometrico>(a =>
                a.UsuarioId == usuarioId &&
                a.Acao == EnumAcaoConsentimento.Revogado &&
                a.VersaoTermo == "1.2" &&
                a.Finalidade == "Finalidade institucional."),
            Arg.Any<CancellationToken>());
        await _unitOfWork.Received(1).SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ExecutarAsync_QuandoNaoExisteBiometria_DeveLancarRegraNegocioException()
    {
        var usuarioId = Guid.NewGuid();
        _biometriaRepositorio.ObterPorUsuarioIdAsync(usuarioId, Arg.Any<CancellationToken>())
            .Returns((BiometriaFacial?)null);

        var erro = await Assert.ThrowsAsync<RegraNegocioException>(() => _useCase.ExecutarAsync(usuarioId));

        Assert.Contains("Nenhuma biometria", erro.Message);
        await _auditoriaRepositorio.DidNotReceiveWithAnyArgs().AdicionarAsync(default!, default);
        await _unitOfWork.DidNotReceive().SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }
}
