using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Domain.Entities;

public class EventoAula
{
    public Guid Id { get; private set; }
    public Guid OrganizadorId { get; private set; }
    public string Titulo { get; private set; } = string.Empty;
    public string Descricao { get; private set; } = string.Empty;
    public string Local { get; private set; } = string.Empty;
    public DateTime DataHoraInicio { get; private set; }
    public DateTime DataHoraFim { get; private set; }
    public int ToleranciaMinutosAntes { get; private set; }
    public int ToleranciaMinutosDepois { get; private set; }
    public int CapacidadeMaxima { get; private set; }
    public EnumStatusEvento Status { get; private set; }

    private readonly List<Inscricao> _inscricoes = [];
    public IReadOnlyCollection<Inscricao> Inscricoes => _inscricoes.AsReadOnly();

    private EventoAula() { }

    public EventoAula(
        Guid organizadorId,
        string titulo,
        string descricao,
        string local,
        DateTime dataHoraInicio,
        DateTime dataHoraFim,
        int toleranciaMinutosAntes,
        int toleranciaMinutosDepois,
        int capacidadeMaxima)
    {
        if (string.IsNullOrWhiteSpace(titulo))
            throw new RegraNegocioException("O título do evento ou aula é obrigatório.");

        if (dataHoraFim <= dataHoraInicio)
            throw new RegraNegocioException("A data/hora de término deve ser posterior ao início.");

        if (capacidadeMaxima <= 0)
            throw new RegraNegocioException("A capacidade máxima deve ser maior que zero.");

        Id = Guid.NewGuid();
        OrganizadorId = organizadorId;
        Titulo = titulo.Trim();
        Descricao = descricao?.Trim() ?? string.Empty;
        Local = local?.Trim() ?? string.Empty;
        DataHoraInicio = DateTime.SpecifyKind(dataHoraInicio, DateTimeKind.Utc);
        DataHoraFim = DateTime.SpecifyKind(dataHoraFim, DateTimeKind.Utc);
        ToleranciaMinutosAntes = Math.Max(0, toleranciaMinutosAntes);
        ToleranciaMinutosDepois = Math.Max(0, toleranciaMinutosDepois);
        CapacidadeMaxima = capacidadeMaxima;
        Status = EnumStatusEvento.Agendado;
    }

    public void IniciarEvento()
    {
        if (Status == EnumStatusEvento.Cancelado || Status == EnumStatusEvento.Encerrado)
            throw new RegraNegocioException("Não é possível iniciar um evento encerrado ou cancelado.");

        Status = EnumStatusEvento.EmAndamento;
    }

    public void EncerrarEvento()
    {
        if (Status == EnumStatusEvento.Cancelado)
            throw new RegraNegocioException("Um evento cancelado não pode ser encerrado.");

        Status = EnumStatusEvento.Encerrado;
    }

    public void ValidarJanelaCheckIn(DateTime agoraUtc)
    {
        if (Status != EnumStatusEvento.EmAndamento)
            throw new RegraNegocioException("O check-in só é permitido enquanto o evento estiver em andamento.");

        var inicioPermitido = DataHoraInicio.AddMinutes(-ToleranciaMinutosAntes);
        var fimPermitido = DataHoraFim.AddMinutes(ToleranciaMinutosDepois);

        if (agoraUtc < inicioPermitido || agoraUtc > fimPermitido)
            throw new RegraNegocioException("Fora da janela de horário permitida para registro de presença.");
    }
}