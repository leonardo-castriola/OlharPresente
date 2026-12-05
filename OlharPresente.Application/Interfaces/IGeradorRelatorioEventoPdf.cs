using OlharPresente.Domain.Entities;

namespace OlharPresente.Application.Interfaces;

public interface IGeradorRelatorioEventoPdf
{
    byte[] GerarRelatorioEvento(EventoAula evento);
}
