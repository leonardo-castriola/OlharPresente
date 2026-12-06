using NSubstitute;
using OlharPresente.Application.DTOs;
using OlharPresente.Application.UseCases.Eventos;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.TestesUnitarios.UseCases;

public class CriarEventoAulaUseCaseTests
{
    private readonly IEventoAulaRepositorio _eventoRepositorio = Substitute.For<IEventoAulaRepositorio>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();

    [Fact]
    public async Task ExecutarAsync_ComDadosValidos_DevePersistirEventoERetornarDtoCompleto()
    {
        var organizadorId = Guid.NewGuid();
        var inicio = DateTime.UtcNow.AddHours(2);
        var fim = inicio.AddHours(2);
        var request = new CriarEventoAulaRequest(
            "  Workshop Arquitetura  ",
            "  Sessão prática  ",
            "  Auditório 01  ",
            inicio,
            fim,
            ToleranciaMinutosAntes: 20,
            ToleranciaMinutosDepois: 15,
            CapacidadeMaxima: 50,
            Apresentador: "  Prof. Carlos  ");

        var useCase = new CriarEventoAulaUseCase(_eventoRepositorio, _unitOfWork);

        var resposta = await useCase.ExecutarAsync(organizadorId, request);

        Assert.NotEqual(Guid.Empty, resposta.Id);
        Assert.Equal("Workshop Arquitetura", resposta.Titulo);
        Assert.Equal("Sessão prática", resposta.Descricao);
        Assert.Equal("Auditório 01", resposta.Local);
        Assert.Equal("Prof. Carlos", resposta.Apresentador);
        Assert.Equal(20, resposta.ToleranciaMinutosAntes);
        Assert.Equal(15, resposta.ToleranciaMinutosDepois);
        Assert.Equal(50, resposta.CapacidadeMaxima);
        Assert.Equal(0, resposta.TotalInscritos);
        Assert.Equal(EnumStatusEvento.Agendado, resposta.Status);

        await _eventoRepositorio.Received(1).AdicionarAsync(Arg.Any<EventoAula>(), Arg.Any<CancellationToken>());
        await _unitOfWork.Received(1).SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }
}
