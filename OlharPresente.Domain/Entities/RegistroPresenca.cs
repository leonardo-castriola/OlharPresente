using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Domain.Entities;

public class RegistroPresenca
{
    public Guid Id { get; private set; }
    public Guid InscricaoId { get; private set; }
    public DateTime DataHoraCheckIn { get; private set; }
    public EnumMetodoCheckIn Metodo { get; private set; }
    public decimal? NivelConfianca { get; private set; }
    public Guid? OperadorFallbackId { get; private set; }

    public Inscricao? Inscricao { get; private set; }

    private RegistroPresenca() { }

    public static RegistroPresenca CriarPorReconhecimentoFacial(
        Guid inscricaoId,
        decimal nivelConfianca,
        DateTime? dataHoraCheckInUtc = null)
    {
        if (nivelConfianca < 0 || nivelConfianca > 1)
            throw new RegraNegocioException("O nível de confiança deve estar entre 0 e 1.");

        return new RegistroPresenca
        {
            Id = Guid.NewGuid(),
            InscricaoId = inscricaoId,
            DataHoraCheckIn = dataHoraCheckInUtc.HasValue
                ? DateTime.SpecifyKind(dataHoraCheckInUtc.Value, DateTimeKind.Utc)
                : DateTime.UtcNow,
            Metodo = EnumMetodoCheckIn.ReconhecimentoFacial,
            NivelConfianca = nivelConfianca
        };
    }

    public static RegistroPresenca CriarPorFallbackManual(
        Guid inscricaoId,
        Guid operadorId,
        DateTime? dataHoraCheckInUtc = null)
    {
        if (operadorId == Guid.Empty)
            throw new RegraNegocioException("O identificador do operador é obrigatório no check-in manual.");

        return new RegistroPresenca
        {
            Id = Guid.NewGuid(),
            InscricaoId = inscricaoId,
            DataHoraCheckIn = dataHoraCheckInUtc.HasValue
                ? DateTime.SpecifyKind(dataHoraCheckInUtc.Value, DateTimeKind.Utc)
                : DateTime.UtcNow,
            Metodo = EnumMetodoCheckIn.ManualFallback,
            OperadorFallbackId = operadorId
        };
    }
}