using NSubstitute;
using OlharPresente.Application.Interfaces;
using OlharPresente.Application.UseCases.CheckIn;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.TestesUnitarios.UseCases;

public class RealizarCheckInFacialUseCaseTests
{
    private readonly IEventoAulaRepositorio _eventoRepositorio = Substitute.For<IEventoAulaRepositorio>();
    private readonly IBiometriaFacialRepositorio _biometriaRepositorio = Substitute.For<IBiometriaFacialRepositorio>();
    private readonly IInscricaoRepositorio _inscricaoRepositorio = Substitute.For<IInscricaoRepositorio>();
    private readonly IRegistroPresencaRepositorio _presencaRepositorio = Substitute.For<IRegistroPresencaRepositorio>();
    private readonly IUsuarioRepositorio _usuarioRepositorio = Substitute.For<IUsuarioRepositorio>();
    private readonly IServicoVisaoComputacional _servicoVisao = Substitute.For<IServicoVisaoComputacional>();
    private readonly INotificadorPresencaTempoReal _notificador = Substitute.For<INotificadorPresencaTempoReal>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly RealizarCheckInFacialUseCase _useCase;

    public RealizarCheckInFacialUseCaseTests()
    {
        _useCase = new RealizarCheckInFacialUseCase(
            _eventoRepositorio,
            _biometriaRepositorio,
            _inscricaoRepositorio,
            _presencaRepositorio,
            _usuarioRepositorio,
            _servicoVisao,
            _notificador,
            _unitOfWork);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoEventoNaoEstaEmAndamento_DeveLancarRegraNegocioException()
    {
        // Arrange: evento criado fica com status Agendado por padrão
        var evento = CriarEventoAtivoNoHorario();
        _eventoRepositorio.ObterPorIdAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);
        using var stream = new MemoryStream([1, 2, 3]);

        // Act & Assert
        var excecao = await Assert.ThrowsAsync<RegraNegocioException>(() =>
            _useCase.ExecutarAsync(evento.Id, stream, "frame.jpg", "image/jpeg"));

        Assert.Contains("em andamento", excecao.Message);
        await _servicoVisao.DidNotReceiveWithAnyArgs().ExtrairVetorFacialAsync(default!, default!, default!, default);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoRostoNaoCorrespondeANenhumInscrito_DeveLancarRegraNegocioException()
    {
        // Arrange
        var evento = CriarEventoAtivoNoHorario();
        evento.IniciarEvento();
        var vetorCapturado = Enumerable.Repeat(0.03f, 512).ToArray();

        _eventoRepositorio.ObterPorIdAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);
        _servicoVisao.ExtrairVetorFacialAsync(Arg.Any<Stream>(), Arg.Any<string>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(new ResultadoExtracaoVetor(true, 1, vetorCapturado, 0.97m, null));

        _biometriaRepositorio.BuscarMaisSimilarNoEventoAsync(
                evento.Id, vetorCapturado, Arg.Any<decimal>(), Arg.Any<CancellationToken>())
            .Returns(((Guid, string, decimal)?)null);

        using var stream = new MemoryStream([1, 2, 3]);

        // Act & Assert
        var excecao = await Assert.ThrowsAsync<RegraNegocioException>(() =>
            _useCase.ExecutarAsync(evento.Id, stream, "frame.jpg", "image/jpeg"));

        Assert.Contains("não reconhecido", excecao.Message);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoIdentificadoComSucesso_DeveGravarPresencaENotificarTempoReal()
    {
        // Arrange
        var evento = CriarEventoAtivoNoHorario();
        evento.IniciarEvento();

        var participante = new Usuario("Adriana Carmo", "adriana@teste.com", "98765432100", "hash", EnumPerfilUsuario.Participante);
        var inscricao = new Inscricao(evento.Id, participante.Id);
        var vetorCapturado = Enumerable.Repeat(0.04f, 512).ToArray();

        _eventoRepositorio.ObterPorIdAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);
        _servicoVisao.ExtrairVetorFacialAsync(Arg.Any<Stream>(), Arg.Any<string>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(new ResultadoExtracaoVetor(true, 1, vetorCapturado, 0.99m, null));

        _biometriaRepositorio.BuscarMaisSimilarNoEventoAsync(
                evento.Id, vetorCapturado, Arg.Any<decimal>(), Arg.Any<CancellationToken>())
            .Returns((participante.Id, participante.NomeCompleto, 0.8750m));

        _inscricaoRepositorio.ObterPorEventoEUsuarioAsync(evento.Id, participante.Id, Arg.Any<CancellationToken>())
            .Returns(inscricao);
        _presencaRepositorio.ObterPorInscricaoIdAsync(inscricao.Id, Arg.Any<CancellationToken>())
            .Returns((RegistroPresenca?)null);
        _usuarioRepositorio.ObterPorIdAsync(participante.Id, Arg.Any<CancellationToken>())
            .Returns(participante);

        using var stream = new MemoryStream([1, 2, 3]);

        // Act
        var resposta = await _useCase.ExecutarAsync(evento.Id, stream, "frame.jpg", "image/jpeg");

        // Assert
        Assert.True(resposta.PresencaConfirmada);
        Assert.False(resposta.JaEstavaRegistrado);
        Assert.Equal(participante.NomeCompleto, resposta.NomeParticipante);
        Assert.Equal(0.8750m, resposta.NivelConfianca);

        await _presencaRepositorio.Received(1).AdicionarAsync(
            Arg.Is<RegistroPresenca>(r => r.InscricaoId == inscricao.Id && r.Metodo == EnumMetodoCheckIn.ReconhecimentoFacial),
            Arg.Any<CancellationToken>());
        await _unitOfWork.Received(1).SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
        await _notificador.Received(1).NotificarNovoCheckInAsync(
            Arg.Is<NotificacaoCheckInDto>(n => n.UsuarioId == participante.Id && n.EventoAulaId == evento.Id),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ExecutarAsync_QuandoPresencaJaExiste_DeveAplicarIdempotenciaSemDuplicarRegistro()
    {
        // Arrange
        var evento = CriarEventoAtivoNoHorario();
        evento.IniciarEvento();

        var participanteId = Guid.NewGuid();
        var inscricao = new Inscricao(evento.Id, participanteId);
        var presencaAnterior = RegistroPresenca.CriarPorReconhecimentoFacial(inscricao.Id, 0.85m);
        var vetorCapturado = Enumerable.Repeat(0.04f, 512).ToArray();

        _eventoRepositorio.ObterPorIdAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);
        _servicoVisao.ExtrairVetorFacialAsync(Arg.Any<Stream>(), Arg.Any<string>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(new ResultadoExtracaoVetor(true, 1, vetorCapturado, 0.99m, null));

        _biometriaRepositorio.BuscarMaisSimilarNoEventoAsync(
                evento.Id, vetorCapturado, Arg.Any<decimal>(), Arg.Any<CancellationToken>())
            .Returns((participanteId, "Adriana Carmo", 0.89m));

        _inscricaoRepositorio.ObterPorEventoEUsuarioAsync(evento.Id, participanteId, Arg.Any<CancellationToken>())
            .Returns(inscricao);
        _presencaRepositorio.ObterPorInscricaoIdAsync(inscricao.Id, Arg.Any<CancellationToken>())
            .Returns(presencaAnterior);

        using var stream = new MemoryStream([1, 2, 3]);

        // Act
        var resposta = await _useCase.ExecutarAsync(evento.Id, stream, "frame.jpg", "image/jpeg");

        // Assert
        Assert.True(resposta.PresencaConfirmada);
        Assert.True(resposta.JaEstavaRegistrado);
        await _presencaRepositorio.DidNotReceiveWithAnyArgs().AdicionarAsync(default!, default);
        await _unitOfWork.DidNotReceive().SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
        await _notificador.DidNotReceiveWithAnyArgs().NotificarNovoCheckInAsync(default!, default);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoInscricaoCancelada_DeveLancarRegraNegocioException()
    {
        // Arrange
        var evento = CriarEventoAtivoNoHorario();
        evento.IniciarEvento();

        var participanteId = Guid.NewGuid();
        var inscricao = new Inscricao(evento.Id, participanteId);
        inscricao.Cancelar();
        var vetorCapturado = Enumerable.Repeat(0.04f, 512).ToArray();

        _eventoRepositorio.ObterPorIdAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);
        _servicoVisao.ExtrairVetorFacialAsync(Arg.Any<Stream>(), Arg.Any<string>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(new ResultadoExtracaoVetor(true, 1, vetorCapturado, 0.99m, null));

        _biometriaRepositorio.BuscarMaisSimilarNoEventoAsync(
                evento.Id, vetorCapturado, Arg.Any<decimal>(), Arg.Any<CancellationToken>())
            .Returns((participanteId, "Participante Cancelado", 0.88m));

        _inscricaoRepositorio.ObterPorEventoEUsuarioAsync(evento.Id, participanteId, Arg.Any<CancellationToken>())
            .Returns(inscricao);

        using var stream = new MemoryStream([1, 2, 3]);

        // Act & Assert
        var excecao = await Assert.ThrowsAsync<RegraNegocioException>(() =>
            _useCase.ExecutarAsync(evento.Id, stream, "frame.jpg", "image/jpeg"));

        Assert.Contains("cancelada", excecao.Message);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoOcorrerConflitoUnicidadeConcorrente_DeveRetornarIdempotenteSemDuplicarNotificacao()
    {
        // Arrange: simula duas requisições simultâneas — na 1ª leitura não existe presença,
        // mas no SaveChanges ocorre violação única (23505) e a recarga encontra o registro vencedor.
        var evento = CriarEventoAtivoNoHorario();
        evento.IniciarEvento();

        var participanteId = Guid.NewGuid();
        var inscricao = new Inscricao(evento.Id, participanteId);
        var presencaVencedora = RegistroPresenca.CriarPorReconhecimentoFacial(inscricao.Id, 0.91m);
        var vetorCapturado = Enumerable.Repeat(0.05f, 512).ToArray();

        _eventoRepositorio.ObterPorIdAsync(evento.Id, Arg.Any<CancellationToken>()).Returns(evento);
        _servicoVisao.ExtrairVetorFacialAsync(Arg.Any<Stream>(), Arg.Any<string>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(new ResultadoExtracaoVetor(true, 1, vetorCapturado, 0.98m, null));
        _biometriaRepositorio.BuscarMaisSimilarNoEventoAsync(
                evento.Id, vetorCapturado, Arg.Any<decimal>(), Arg.Any<CancellationToken>())
            .Returns((participanteId, "Adriana Carmo", 0.88m));
        _inscricaoRepositorio.ObterPorEventoEUsuarioAsync(evento.Id, participanteId, Arg.Any<CancellationToken>())
            .Returns(inscricao);

        _presencaRepositorio.ObterPorInscricaoIdAsync(inscricao.Id, Arg.Any<CancellationToken>())
            .Returns((RegistroPresenca?)null, presencaVencedora);

        _unitOfWork.SalvarAlteracoesAsync(Arg.Any<CancellationToken>())
            .Returns<Task<int>>(_ => throw new ConflitoUnicidadeException("Duplicidade concorrente", "IX_registros_presenca_inscricao_id"));

        using var stream = new MemoryStream([1, 2, 3]);

        // Act
        var resposta = await _useCase.ExecutarAsync(evento.Id, stream, "frame.jpg", "image/jpeg");

        // Assert
        Assert.True(resposta.PresencaConfirmada);
        Assert.True(resposta.JaEstavaRegistrado);
        Assert.Equal(presencaVencedora.DataHoraCheckIn, resposta.DataHoraCheckIn);
        Assert.Equal(presencaVencedora.NivelConfianca, resposta.NivelConfianca);
        await _notificador.DidNotReceiveWithAnyArgs().NotificarNovoCheckInAsync(default!, default);
    }

    private static EventoAula CriarEventoAtivoNoHorario()
    {
        var agora = DateTime.UtcNow;
        return new EventoAula(
            organizadorId: Guid.NewGuid(),
            titulo: "Workshop .NET 10 na Prática",
            descricao: "Aula presencial",
            local: "Auditório Principal",
            dataHoraInicio: agora.AddMinutes(-10),
            dataHoraFim: agora.AddHours(2),
            toleranciaMinutosAntes: 15,
            toleranciaMinutosDepois: 30,
            capacidadeMaxima: 50);
    }
}