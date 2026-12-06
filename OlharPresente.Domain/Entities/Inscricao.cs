using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Domain.Entities;

public class Inscricao
{
    public Guid Id { get; private set; }
    public Guid EventoAulaId { get; private set; }
    public Guid UsuarioId { get; private set; }
    public DateTime DataInscricao { get; private set; }
    public EnumStatusInscricao Status { get; private set; }

    public EventoAula? EventoAula { get; private set; }
    public Usuario? Usuario { get; private set; }
    public RegistroPresenca? RegistroPresenca { get; private set; }

    private Inscricao() { }

    public Inscricao(Guid eventoAulaId, Guid usuarioId)
    {
        Id = Guid.NewGuid();
        EventoAulaId = eventoAulaId;
        UsuarioId = usuarioId;
        DataInscricao = DateTime.UtcNow;
        Status = EnumStatusInscricao.Confirmada;
    }

    public void Cancelar()
    {
        if (RegistroPresenca is not null)
            throw new RegraNegocioException("Não é possível cancelar uma inscrição que já possui presença registrada.");

        Status = EnumStatusInscricao.Cancelada;
    }

    public void Reativar()
    {
        Status = EnumStatusInscricao.Confirmada;
        DataInscricao = DateTime.UtcNow;
    }
}