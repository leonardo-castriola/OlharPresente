using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Application.UseCases.Biometria;

public class RevogarBiometriaUseCase(
    IBiometriaFacialRepositorio biometriaRepositorio,
    IUnitOfWork unitOfWork)
{
    public async Task ExecutarAsync(
        Guid usuarioId,
        CancellationToken cancellationToken = default)
    {
        var biometria = await biometriaRepositorio.ObterPorUsuarioIdAsync(usuarioId, cancellationToken)
            ?? throw new RegraNegocioException("Nenhuma biometria facial cadastrada para este usuário.");

        biometriaRepositorio.Remover(biometria);
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);
    }
}
