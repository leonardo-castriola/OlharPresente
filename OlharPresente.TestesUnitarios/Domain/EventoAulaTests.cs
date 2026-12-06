using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.TestesUnitarios.Domain;

public class EventoAulaTests
{
    private static EventoAula CriarEventoPadrao(DateTime inicioUtc, DateTime fimUtc, int toleranciaDepois = 30)
        => new(
            organizadorId: Guid.NewGuid(),
            titulo: "Workshop .NET 11",
            descricao: "Descrição do evento",
            local: "Auditório 40",
            dataHoraInicio: inicioUtc,
            dataHoraFim: fimUtc,
            toleranciaMinutosAntes: 15,
            toleranciaMinutosDepois: toleranciaDepois,
            capacidadeMaxima: 40,
            apresentador: "Prof. João Silva");

    [Fact]
    public void ReabrirEvento_EncerradoDentroDoPrazoDeValidacao_DeveReabrirParaEmAndamento()
    {
        var agora = new DateTime(2026, 12, 21, 12, 15, 0, DateTimeKind.Utc);
        var evento = CriarEventoPadrao(
            inicioUtc: new DateTime(2026, 12, 21, 10, 0, 0, DateTimeKind.Utc),
            fimUtc: new DateTime(2026, 12, 21, 12, 0, 0, DateTimeKind.Utc),
            toleranciaDepois: 30);

        evento.IniciarEvento();
        evento.EncerrarEvento();

        Assert.True(evento.PodeSerReaberto(agora));
        evento.ReabrirEvento(agora);

        Assert.Equal(EnumStatusEvento.EmAndamento, evento.Status);
    }

    [Fact]
    public void ReabrirEvento_EncerradoAposPrazoDeValidacao_DeveLancarRegraNegocioException()
    {
        var aposPrazo = new DateTime(2026, 12, 21, 12, 31, 0, DateTimeKind.Utc);
        var evento = CriarEventoPadrao(
            inicioUtc: new DateTime(2026, 12, 21, 10, 0, 0, DateTimeKind.Utc),
            fimUtc: new DateTime(2026, 12, 21, 12, 0, 0, DateTimeKind.Utc),
            toleranciaDepois: 30);

        evento.IniciarEvento();
        evento.EncerrarEvento();

        Assert.False(evento.PodeSerReaberto(aposPrazo));
        var ex = Assert.Throws<RegraNegocioException>(() => evento.ReabrirEvento(aposPrazo));
        Assert.Contains("prazo limite", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void ValidarExclusao_QuandoEventoNaoEstaEncerrado_DeveLancarRegraNegocioException()
    {
        var inicio = DateTime.UtcNow.AddHours(1);
        var evento = CriarEventoPadrao(inicio, inicio.AddHours(2));

        Assert.Throws<RegraNegocioException>(() => evento.ValidarExclusao());

        evento.IniciarEvento();
        Assert.Throws<RegraNegocioException>(() => evento.ValidarExclusao());

        evento.EncerrarEvento();
        var erro = Record.Exception(() => evento.ValidarExclusao());
        Assert.Null(erro);
    }

    [Fact]
    public void Construtor_QuandoDescricaoExcedeLimite_DeveLancarRegraNegocioException()
    {
        var inicio = DateTime.UtcNow.AddHours(1);
        var descricaoLonga = new string('a', EventoAula.TamanhoMaximoDescricao + 1);

        var ex = Assert.Throws<RegraNegocioException>(() => new EventoAula(
            Guid.NewGuid(),
            "Título válido",
            descricaoLonga,
            "Local",
            inicio,
            inicio.AddHours(2),
            15,
            30,
            40));

        Assert.Contains("1000", ex.Message);
    }

    [Fact]
    public void ValidarJanelaCheckIn_DeveRespeitarToleranciaAntesEDepoisNosLimitesExatos()
    {
        var inicio = new DateTime(2026, 12, 21, 14, 0, 0, DateTimeKind.Utc);
        var fim = new DateTime(2026, 12, 21, 16, 0, 0, DateTimeKind.Utc);
        var evento = new EventoAula(
            Guid.NewGuid(),
            "Workshop Janela",
            "Teste de tolerâncias",
            "Sala 01",
            inicio,
            fim,
            toleranciaMinutosAntes: 15,
            toleranciaMinutosDepois: 20,
            capacidadeMaxima: 10);
        evento.IniciarEvento(inicio.AddHours(-1));

        var exAntes = Assert.Throws<RegraNegocioException>(() =>
            evento.ValidarJanelaCheckIn(inicio.AddMinutes(-15).AddSeconds(-1)));
        Assert.Contains("ainda não foi liberado", exAntes.Message, StringComparison.OrdinalIgnoreCase);

        Assert.Null(Record.Exception(() => evento.ValidarJanelaCheckIn(inicio.AddMinutes(-15))));
        Assert.Null(Record.Exception(() => evento.ValidarJanelaCheckIn(inicio.AddMinutes(30))));
        Assert.Null(Record.Exception(() => evento.ValidarJanelaCheckIn(fim.AddMinutes(20))));

        var exDepois = Assert.Throws<RegraNegocioException>(() =>
            evento.ValidarJanelaCheckIn(fim.AddMinutes(20).AddSeconds(1)));
        Assert.Contains("já encerrou", exDepois.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void IniciarEvento_QuandoPrazoValidacaoJaExpirou_DeveLancarRegraNegocioException()
    {
        var inicio = new DateTime(2026, 12, 21, 10, 0, 0, DateTimeKind.Utc);
        var fim = new DateTime(2026, 12, 21, 12, 0, 0, DateTimeKind.Utc);
        var evento = CriarEventoPadrao(inicio, fim, toleranciaDepois: 10);

        var ex = Assert.Throws<RegraNegocioException>(() => evento.IniciarEvento(fim.AddMinutes(11)));
        Assert.Contains("já expirou", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Construtor_QuandoToleranciaNegativa_DeveLancarRegraNegocioException()
    {
        var inicio = DateTime.UtcNow.AddHours(1);
        var fim = inicio.AddHours(2);

        Assert.Throws<RegraNegocioException>(() => new EventoAula(
            Guid.NewGuid(), "Evento", "Desc", "Local", inicio, fim, -1, 10, 20));

        Assert.Throws<RegraNegocioException>(() => new EventoAula(
            Guid.NewGuid(), "Evento", "Desc", "Local", inicio, fim, 10, -5, 20));
    }

    [Fact]
    public void Construtor_QuandoRecebeDataLocal_DeveConverterCorretamenteParaUtc()
    {
        var inicioUtcEsperado = new DateTime(2026, 12, 21, 15, 0, 0, DateTimeKind.Utc);
        var fimUtcEsperado = new DateTime(2026, 12, 21, 17, 0, 0, DateTimeKind.Utc);

        var evento = CriarEventoPadrao(inicioUtcEsperado.ToLocalTime(), fimUtcEsperado.ToLocalTime());

        Assert.Equal(DateTimeKind.Utc, evento.DataHoraInicio.Kind);
        Assert.Equal(inicioUtcEsperado, evento.DataHoraInicio);
        Assert.Equal(fimUtcEsperado, evento.DataHoraFim);
    }

    [Fact]
    public void ReabrirPorTempoDeterminado_QuandoEventoEncerradoAposPrazo_DeveReabrirEstenderJanelaEPreservarDataFimOriginal()
    {
        var inicio = new DateTime(2026, 12, 21, 10, 0, 0, DateTimeKind.Utc);
        var fim = new DateTime(2026, 12, 21, 12, 0, 0, DateTimeKind.Utc);
        var evento = CriarEventoPadrao(inicio, fim, toleranciaDepois: 10);
        evento.IniciarEvento(inicio);
        evento.EncerrarEvento();

        var agoraAposPrazo = fim.AddHours(2);
        Assert.True(evento.PrazoValidacaoExpirado(agoraAposPrazo));

        evento.ReabrirPorTempoDeterminado(agoraAposPrazo, minutosAdicionais: 30);

        Assert.Equal(EnumStatusEvento.EmAndamento, evento.Status);
        Assert.Equal(fim, evento.DataHoraFim);
        Assert.Equal(agoraAposPrazo.AddMinutes(30), evento.DataHoraLimiteReabertura);
        Assert.False(evento.PrazoValidacaoExpirado(agoraAposPrazo.AddMinutes(29)));
        Assert.Null(Record.Exception(() => evento.ValidarJanelaCheckIn(agoraAposPrazo.AddMinutes(29))));

        Assert.True(evento.PrazoValidacaoExpirado(agoraAposPrazo.AddMinutes(31)));
        var ex = Assert.Throws<RegraNegocioException>(() => evento.ValidarJanelaCheckIn(agoraAposPrazo.AddMinutes(31)));
        Assert.Contains("reabertura temporária", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-15)]
    [InlineData(1441)]
    public void ReabrirPorTempoDeterminado_QuandoMinutosForaDoIntervalo_DeveLancarRegraNegocioException(int minutos)
    {
        var inicio = new DateTime(2026, 12, 21, 10, 0, 0, DateTimeKind.Utc);
        var fim = new DateTime(2026, 12, 21, 12, 0, 0, DateTimeKind.Utc);
        var evento = CriarEventoPadrao(inicio, fim, toleranciaDepois: 10);
        evento.EncerrarEvento();

        var ex = Assert.Throws<RegraNegocioException>(() =>
            evento.ReabrirPorTempoDeterminado(fim.AddHours(1), minutos));
        Assert.Contains("1 e 1440", ex.Message);
    }

    [Fact]
    public void ReabrirPorTempoDeterminado_QuandoEventoNaoEstaEncerrado_DeveLancarRegraNegocioException()
    {
        var inicio = DateTime.UtcNow.AddHours(1);
        var evento = CriarEventoPadrao(inicio, inicio.AddHours(2));

        Assert.Throws<RegraNegocioException>(() => evento.ReabrirPorTempoDeterminado(DateTime.UtcNow, 30));

        evento.IniciarEvento(DateTime.UtcNow);
        Assert.Throws<RegraNegocioException>(() => evento.ReabrirPorTempoDeterminado(DateTime.UtcNow, 30));
    }
}
