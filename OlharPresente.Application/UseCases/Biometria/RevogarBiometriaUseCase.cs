using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Application.UseCases.Biometria;

public class RevogarBiometriaUseCase(
    IBiometriaFacialRepositorio biometriaRepositorio,
    IAuditoriaConsentimentoRepositorio auditoriaRepositorio,
    IUnitOfWork unitOfWork)
{
    public async Task ExecutarAsync(
        Guid usuarioId,
        CancellationToken cancellationToken = default)
    {
        var biometria = await biometriaRepositorio.ObterPorUsuarioIdAsync(usuarioId, cancellationToken)
            ?? throw new RegraNegocioException("Nenhuma biometria facial cadastrada para este usuário.");

        var auditoriaRevogacao = new AuditoriaConsentimentoBiometrico(
            usuarioId,
            EnumAcaoConsentimento.Revogado,
            biometria.VersaoTermoConsentimento,
            biometria.FinalidadeTratamento,
            "Consentimento revogado e vetor facial excluído fisicamente a pedido do titular.");

        biometriaRepositorio.Remover(biometria);
        await auditoriaRepositorio.AdicionarAsync(auditoriaRevogacao, cancellationToken);
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);
    }
}
