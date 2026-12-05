using NSubstitute;
using OlharPresente.Application.UseCases.Biometria;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.TestesUnitarios.UseCases;

public class DescartarBiometriasExpiradasUseCaseTests
{
    private readonly IBiometriaFacialRepositorio _biometriaRepositorio = Substitute.For<IBiometriaFacialRepositorio>();
    private readonly IAuditoriaConsentimentoRepositorio _auditoriaRepositorio = Substitute.For<IAuditoriaConsentimentoRepositorio>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly DescartarBiometriasExpiradasUseCase _useCase;

    public DescartarBiometriasExpiradasUseCaseTests()
    {
        _useCase = new DescartarBiometriasExpiradasUseCase(
            _biometriaRepositorio,
            _auditoriaRepositorio,
            _unitOfWork);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoHaBiometriasExpiradas_DeveDescartarERegistrarAuditoria()
    {
        var referencia = DateTime.UtcNow.AddDays(400);
        var bio1 = new BiometriaFacial(Guid.NewGuid(), Enumerable.Repeat(0.01f, 512).ToArray(), true, "1.0");
        var bio2 = new BiometriaFacial(Guid.NewGuid(), Enumerable.Repeat(0.02f, 512).ToArray(), true, "1.1");

        _biometriaRepositorio.ListarExpiradasAsync(referencia, 100, Arg.Any<CancellationToken>())
            .Returns([bio1, bio2]);

        var removidos = await _useCase.ExecutarAsync(referencia);

        Assert.Equal(2, removidos);
        _biometriaRepositorio.Received(1).Remover(bio1);
        _biometriaRepositorio.Received(1).Remover(bio2);
        await _auditoriaRepositorio.Received(2).AdicionarAsync(
            Arg.Is<AuditoriaConsentimentoBiometrico>(a => a.Acao == EnumAcaoConsentimento.DescartadoPorRetencao),
            Arg.Any<CancellationToken>());
        await _unitOfWork.Received(1).SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ExecutarAsync_QuandoNaoHaExpiradas_NaoDeveSalvarNemAuditar()
    {
        var referencia = DateTime.UtcNow;
        _biometriaRepositorio.ListarExpiradasAsync(referencia, 100, Arg.Any<CancellationToken>())
            .Returns([]);

        var removidos = await _useCase.ExecutarAsync(referencia);

        Assert.Equal(0, removidos);
        await _auditoriaRepositorio.DidNotReceiveWithAnyArgs().AdicionarAsync(default!, default);
        await _unitOfWork.DidNotReceive().SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }
}
