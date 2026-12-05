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
}
