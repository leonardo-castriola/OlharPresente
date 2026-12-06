using NSubstitute;
using OlharPresente.Application.UseCases.Eventos;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.TestesUnitarios.UseCases;

public class InscricaoUseCasesTests
{
    private readonly IEventoAulaRepositorio _eventoRepositorio = Substitute.For<IEventoAulaRepositorio>();
    private readonly IInscricaoRepositorio _inscricaoRepositorio = Substitute.For<IInscricaoRepositorio>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();

    [Fact]
    public async Task CancelarInscricao_QuandoAtivaSemPresenca_DeveCancelarESalvar()
    {
        var evento = CriarEventoAberto();
        var usuarioId = Guid.NewGuid();
        var inscricao = new Inscricao(evento.Id, usuarioId);

        _eventoRepositorio.ObterPorIdAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);
        _inscricaoRepositorio.ObterPorEventoEUsuarioAsync(evento.Id, usuarioId, Arg.Any<CancellationToken>()).Returns(inscricao);

        var useCase = new CancelarInscricaoUseCase(_eventoRepositorio, _inscricaoRepositorio, _unitOfWork);

        await useCase.ExecutarAsync(evento.Id, usuarioId);

        Assert.Equal(EnumStatusInscricao.Cancelada, inscricao.Status);
        await _unitOfWork.Received(1).SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task CancelarInscricao_QuandoEventoEncerrado_DeveLancarRegraNegocioException()
    {
        var evento = CriarEventoAberto();
        evento.IniciarEvento();
        evento.EncerrarEvento();
        var usuarioId = Guid.NewGuid();

        _eventoRepositorio.ObterPorIdAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);

        var useCase = new CancelarInscricaoUseCase(_eventoRepositorio, _inscricaoRepositorio, _unitOfWork);

        await Assert.ThrowsAsync<RegraNegocioException>(() => useCase.ExecutarAsync(evento.Id, usuarioId));
        await _unitOfWork.DidNotReceive().SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task CancelarInscricao_QuandoNaoExisteInscricaoAtiva_DeveLancarRegraNegocioException()
    {
        var evento = CriarEventoAberto();
        var usuarioId = Guid.NewGuid();

        _eventoRepositorio.ObterPorIdAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);
        _inscricaoRepositorio.ObterPorEventoEUsuarioAsync(evento.Id, usuarioId, Arg.Any<CancellationToken>())
            .Returns((Inscricao?)null);

        var useCase = new CancelarInscricaoUseCase(_eventoRepositorio, _inscricaoRepositorio, _unitOfWork);

        await Assert.ThrowsAsync<RegraNegocioException>(() => useCase.ExecutarAsync(evento.Id, usuarioId));
    }

    [Fact]
    public async Task InscreverNovamente_QuandoInscricaoAnteriorEstavaCancelada_DeveReativarSemInserirDuplicada()
    {
        var evento = CriarEventoAberto();
        var usuarioId = Guid.NewGuid();
        var inscricaoCancelada = new Inscricao(evento.Id, usuarioId);
        inscricaoCancelada.Cancelar();

        _eventoRepositorio.ObterPorIdAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);
        _inscricaoRepositorio.ObterPorEventoEUsuarioAsync(evento.Id, usuarioId, Arg.Any<CancellationToken>())
            .Returns(inscricaoCancelada);
        _inscricaoRepositorio.ContarConfirmadasNoEventoAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(2);

        var useCase = new InscreverParticipanteUseCase(_eventoRepositorio, _inscricaoRepositorio, _unitOfWork);

        var idRetornado = await useCase.ExecutarAsync(evento.Id, usuarioId);

        Assert.Equal(inscricaoCancelada.Id, idRetornado);
        Assert.Equal(EnumStatusInscricao.Confirmada, inscricaoCancelada.Status);
        await _inscricaoRepositorio.DidNotReceiveWithAnyArgs().AdicionarAsync(default!, default);
        await _unitOfWork.Received(1).SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }

    private static EventoAula CriarEventoAberto()
    {
        var agora = DateTime.UtcNow;
        return new EventoAula(
            Guid.NewGuid(),
            "Workshop .NET 11",
            "Descrição do evento",
            "Auditório 20",
            agora.AddHours(1),
            agora.AddHours(3),
            15,
            30,
            40,
            "Prof. André Maia");
    }
}
