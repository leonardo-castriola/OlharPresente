using OlharPresente.Domain.Entities;

namespace OlharPresente.Application.Interfaces;

public interface IServicoTokenJwt
{
    string GerarToken(Usuario usuario);
}