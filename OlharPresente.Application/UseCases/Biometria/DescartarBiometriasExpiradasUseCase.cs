using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Application.UseCases.Biometria;

public class DescartarBiometriasExpiradasUseCase(
    IBiometriaFacialRepositorio biometriaRepositorio,
    IAuditoriaConsentimentoRepositorio auditoriaRepositorio,
    IUnitOfWork unitOfWork)
{
    public async Task<int> ExecutarAsync(
        DateTime? referenciaUtc = null,
        int loteMaximo = 100,
        CancellationToken cancellationToken = default)
    {
        var agora = referenciaUtc ?? DateTime.UtcNow;
        var expiradas = await biometriaRepositorio.ListarExpiradasAsync(agora, loteMaximo, cancellationToken);
        if (expiradas.Count == 0)
            return 0;

        foreach (var biometria in expiradas)
        {
            biometriaRepositorio.Remover(biometria);
            var auditoria = new AuditoriaConsentimentoBiometrico(
                biometria.UsuarioId,
                EnumAcaoConsentimento.DescartadoPorRetencao,
                biometria.VersaoTermoConsentimento,
                biometria.FinalidadeTratamento,
                $"Vetor facial descartado automaticamente após vencimento do prazo de retenção em {biometria.DataExpiracaoRetencao:yyyy-MM-dd HH:mm:ss} UTC.",
                agora);

            await auditoriaRepositorio.AdicionarAsync(auditoria, cancellationToken);
        }

        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);
        return expiradas.Count;
    }
}
