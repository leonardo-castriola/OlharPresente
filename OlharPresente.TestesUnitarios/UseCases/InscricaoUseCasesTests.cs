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

    public InscricaoUseCasesTests()
    {
        _unitOfWork.ExecutarEmTransacaoAsync(Arg.Any<Func<CancellationToken, Task<Guid>>>(), Arg.Any<CancellationToken>())
            .Returns(ci => ci.Arg<Func<CancellationToken, Task<Guid>>>()(ci.Arg<CancellationToken>()));
    }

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

        _eventoRepositorio.ObterPorIdParaAtualizacaoAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);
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

    [Fact]
    public async Task Inscrever_QuandoCapacidadeMaximaAtingida_DeveLancarRegraNegocioException()
    {
        var evento = CriarEventoAberto(capacidadeMaxima: 2);
        var usuarioId = Guid.NewGuid();

        _eventoRepositorio.ObterPorIdParaAtualizacaoAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);
        _inscricaoRepositorio.ObterPorEventoEUsuarioAsync(evento.Id, usuarioId, Arg.Any<CancellationToken>())
            .Returns((Inscricao?)null);
        _inscricaoRepositorio.ContarConfirmadasNoEventoAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(2);

        var useCase = new InscreverParticipanteUseCase(_eventoRepositorio, _inscricaoRepositorio, _unitOfWork);

        var ex = await Assert.ThrowsAsync<RegraNegocioException>(() => useCase.ExecutarAsync(evento.Id, usuarioId));
        Assert.Contains("Capacidade máxima", ex.Message, StringComparison.OrdinalIgnoreCase);
        await _unitOfWork.DidNotReceive().SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Inscrever_QuandoPrazoEventoExpirou_DeveLancarRegraNegocioException()
    {
        var agora = DateTime.UtcNow;
        var eventoExpirado = new EventoAula(
            Guid.NewGuid(),
            "Evento Expirado",
            "Desc",
            "Sala",
            agora.AddHours(-3),
            agora.AddHours(-1),
            15,
            10,
            40);
        var usuarioId = Guid.NewGuid();

        _eventoRepositorio.ObterPorIdParaAtualizacaoAsync(eventoExpirado.Id, Arg.Any<CancellationToken>()).Returns(eventoExpirado);

        var useCase = new InscreverParticipanteUseCase(_eventoRepositorio, _inscricaoRepositorio, _unitOfWork);

        var ex = await Assert.ThrowsAsync<RegraNegocioException>(() => useCase.ExecutarAsync(eventoExpirado.Id, usuarioId));
        Assert.Contains("expirou", ex.Message, StringComparison.OrdinalIgnoreCase);
        await _unitOfWork.DidNotReceive().SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }

    private static EventoAula CriarEventoAberto(int capacidadeMaxima = 40)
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
            capacidadeMaxima,
            "Prof. André Maia");
    }
}
