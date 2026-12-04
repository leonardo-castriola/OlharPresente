using OlharPresente.Application.DTOs;
using OlharPresente.Application.Interfaces;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Application.UseCases.Autenticacao;

public class LoginUseCase(
    IUsuarioRepositorio usuarioRepositorio,
    IServicoCriptografiaSenha criptografiaSenha,
    IServicoTokenJwt servicoTokenJwt)
{
    public async Task<AuthResponse> ExecutarAsync(
        LoginRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Senha))
            throw new RegraNegocioException("E-mail e senha são obrigatórios.");

        var usuario = await usuarioRepositorio.ObterPorEmailAsync(request.Email.Trim(), cancellationToken);
        if (usuario is null || !criptografiaSenha.VerificarSenha(request.Senha, usuario.SenhaHash))
            throw new RegraNegocioException("E-mail ou senha inválidos.");

        if (!usuario.Ativo)
            throw new RegraNegocioException("Este usuário encontra-se inativo.");

        var token = servicoTokenJwt.GerarToken(usuario);

        return new AuthResponse(usuario.Id, usuario.NomeCompleto, usuario.Email, usuario.Perfil, token);
    }
}
