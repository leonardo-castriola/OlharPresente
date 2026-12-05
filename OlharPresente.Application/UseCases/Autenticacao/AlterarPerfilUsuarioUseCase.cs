using OlharPresente.Application.DTOs;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Application.UseCases.Autenticacao;

public class AlterarPerfilUsuarioUseCase(
    IUsuarioRepositorio usuarioRepositorio,
    IAuditoriaAlteracaoPerfilRepositorio auditoriaPerfilRepositorio,
    IUnitOfWork unitOfWork)
{
    public async Task<UsuarioPerfilResponse> ExecutarAsync(
        Guid administradorOperadorId,
        Guid usuarioAlvoId,
        AlterarPerfilUsuarioRequest request,
        CancellationToken cancellationToken = default)
    {
        if (administradorOperadorId == usuarioAlvoId && request.NovoPerfil != EnumPerfilUsuario.Administrador)
            throw new RegraNegocioException("Um administrador não pode remover o próprio perfil administrativo.");

        var usuario = await usuarioRepositorio.ObterPorIdAsync(usuarioAlvoId, cancellationToken)
            ?? throw new RegraNegocioException("Usuário não encontrado.");

        var perfilAnterior = usuario.Perfil;
        usuario.AlterarPerfil(request.NovoPerfil);

        var auditoria = new AuditoriaAlteracaoPerfil(
            administradorOperadorId,
            usuario.Id,
            perfilAnterior,
            request.NovoPerfil);

        await auditoriaPerfilRepositorio.AdicionarAsync(auditoria, cancellationToken);
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);

        return new UsuarioPerfilResponse(
            usuario.Id,
            usuario.NomeCompleto,
            usuario.Email,
            usuario.Perfil);
    }
}
