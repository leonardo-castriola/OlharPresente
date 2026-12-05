using NSubstitute;
using OlharPresente.Application.DTOs;
using OlharPresente.Application.Interfaces;
using OlharPresente.Application.UseCases.CheckIn;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.TestesUnitarios.UseCases;

public class RealizarCheckInManualUseCaseTests
{
    private readonly IEventoAulaRepositorio _eventoRepositorio = Substitute.For<IEventoAulaRepositorio>();
    private readonly IUsuarioRepositorio _usuarioRepositorio = Substitute.For<IUsuarioRepositorio>();
    private readonly IInscricaoRepositorio _inscricaoRepositorio = Substitute.For<IInscricaoRepositorio>();
    private readonly IRegistroPresencaRepositorio _presencaRepositorio = Substitute.For<IRegistroPresencaRepositorio>();
    private readonly INotificadorPresencaTempoReal _notificador = Substitute.For<INotificadorPresencaTempoReal>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly RealizarCheckInManualUseCase _useCase;

    public RealizarCheckInManualUseCaseTests()
    {
        _useCase = new RealizarCheckInManualUseCase(
            _eventoRepositorio,
            _usuarioRepositorio,
            _inscricaoRepositorio,
            _presencaRepositorio,
            _notificador,
            _unitOfWork);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoValido_DeveRegistrarPresencaManualENotificarTempoReal()
    {
        var evento = CriarEventoEmAndamento();
        var operadorId = Guid.NewGuid();
        var participante = new Usuario("Carlos Silva", "carlos@teste.com", "12345678900", "hash", EnumPerfilUsuario.Participante);
        var inscricao = new Inscricao(evento.Id, participante.Id);

        _eventoRepositorio.ObterPorIdAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);
        _usuarioRepositorio.ObterPorDocumentoAsync("12345678900", Arg.Any<CancellationToken>()).Returns(participante);
        _inscricaoRepositorio.ObterPorEventoEUsuarioAsync(evento.Id, participante.Id, Arg.Any<CancellationToken>()).Returns(inscricao);
        _presencaRepositorio.ObterPorInscricaoIdAsync(inscricao.Id, Arg.Any<CancellationToken>()).Returns((RegistroPresenca?)null);

        var resposta = await _useCase.ExecutarAsync(
            evento.Id,
            operadorId,
            new CheckInFallbackManualRequest(" 12345678900 "));

        Assert.True(resposta.PresencaConfirmada);
        Assert.False(resposta.JaEstavaRegistrado);
        Assert.Equal(EnumMetodoCheckIn.ManualFallback.ToString(), resposta.Metodo);

        await _presencaRepositorio.Received(1).AdicionarAsync(
            Arg.Is<RegistroPresenca>(r =>
                r.InscricaoId == inscricao.Id &&
                r.Metodo == EnumMetodoCheckIn.ManualFallback &&
                r.OperadorFallbackId == operadorId),
            Arg.Any<CancellationToken>());
        await _unitOfWork.Received(1).SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
        await _notificador.Received(1).NotificarNovoCheckInAsync(
            Arg.Is<NotificacaoCheckInDto>(n => n.UsuarioId == participante.Id && n.EventoAulaId == evento.Id),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ExecutarAsync_QuandoPresencaJaExiste_DeveRetornarIdempotenteSemDuplicar()
    {
        var evento = CriarEventoEmAndamento();
        var participante = new Usuario("Carlos Silva", "carlos@teste.com", "12345678900", "hash", EnumPerfilUsuario.Participante);
        var inscricao = new Inscricao(evento.Id, participante.Id);
        var presencaAnterior = RegistroPresenca.CriarPorReconhecimentoFacial(inscricao.Id, 0.90m);

        _eventoRepositorio.ObterPorIdAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);
        _usuarioRepositorio.ObterPorDocumentoAsync("12345678900", Arg.Any<CancellationToken>()).Returns(participante);
        _inscricaoRepositorio.ObterPorEventoEUsuarioAsync(evento.Id, participante.Id, Arg.Any<CancellationToken>()).Returns(inscricao);
        _presencaRepositorio.ObterPorInscricaoIdAsync(inscricao.Id, Arg.Any<CancellationToken>()).Returns(presencaAnterior);

        var resposta = await _useCase.ExecutarAsync(
            evento.Id,
            Guid.NewGuid(),
            new CheckInFallbackManualRequest("12345678900"));

        Assert.True(resposta.PresencaConfirmada);
        Assert.True(resposta.JaEstavaRegistrado);
        Assert.Equal(EnumMetodoCheckIn.ReconhecimentoFacial.ToString(), resposta.Metodo);
        await _presencaRepositorio.DidNotReceiveWithAnyArgs().AdicionarAsync(default!, default);
        await _unitOfWork.DidNotReceive().SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
        await _notificador.DidNotReceiveWithAnyArgs().NotificarNovoCheckInAsync(default!, default);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoOcorrerConflitoUnicidadeConcorrente_DeveRetornarIdempotenteSemDuplicarNotificacao()
    {
        var evento = CriarEventoEmAndamento();
        var operadorId = Guid.NewGuid();
        var participante = new Usuario("Carlos Silva", "carlos@teste.com", "12345678900", "hash", EnumPerfilUsuario.Participante);
        var inscricao = new Inscricao(evento.Id, participante.Id);
        var presencaVencedora = RegistroPresenca.CriarPorReconhecimentoFacial(inscricao.Id, 0.92m);

        _eventoRepositorio.ObterPorIdAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);
        _usuarioRepositorio.ObterPorDocumentoAsync("12345678900", Arg.Any<CancellationToken>()).Returns(participante);
        _inscricaoRepositorio.ObterPorEventoEUsuarioAsync(evento.Id, participante.Id, Arg.Any<CancellationToken>()).Returns(inscricao);
        _presencaRepositorio.ObterPorInscricaoIdAsync(inscricao.Id, Arg.Any<CancellationToken>())
            .Returns((RegistroPresenca?)null, presencaVencedora);

        _unitOfWork.SalvarAlteracoesAsync(Arg.Any<CancellationToken>())
            .Returns<Task<int>>(_ => throw new ConflitoUnicidadeException("Duplicidade concorrente", "IX_registros_presenca_inscricao_id"));

        var resposta = await _useCase.ExecutarAsync(
            evento.Id,
            operadorId,
            new CheckInFallbackManualRequest("12345678900"));

        Assert.True(resposta.PresencaConfirmada);
        Assert.True(resposta.JaEstavaRegistrado);
        Assert.Equal(presencaVencedora.DataHoraCheckIn, resposta.DataHoraCheckIn);
        Assert.Equal(presencaVencedora.Metodo.ToString(), resposta.Metodo);
        Assert.Equal(presencaVencedora.NivelConfianca, resposta.NivelConfianca);
        await _notificador.DidNotReceiveWithAnyArgs().NotificarNovoCheckInAsync(default!, default);
    }

    private static EventoAula CriarEventoEmAndamento()
    {
        var agora = DateTime.UtcNow;
        var evento = new EventoAula(
            organizadorId: Guid.NewGuid(),
            titulo: "Palestra de Concorrência",
            descricao: "Sessão técnica",
            local: "Sala 01",
            dataHoraInicio: agora.AddMinutes(-10),
            dataHoraFim: agora.AddHours(2),
            toleranciaMinutosAntes: 15,
            toleranciaMinutosDepois: 30,
            capacidadeMaxima: 100);
        evento.IniciarEvento();
        return evento;
    }
}
