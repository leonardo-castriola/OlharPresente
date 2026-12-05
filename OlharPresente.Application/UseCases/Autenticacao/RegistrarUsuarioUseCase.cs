using OlharPresente.Application.DTOs;
using OlharPresente.Application.Interfaces;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Application.UseCases.Autenticacao;

public class RegistrarUsuarioUseCase(
    IUsuarioRepositorio usuarioRepositorio,
    IServicoCriptografiaSenha criptografiaSenha,
    IServicoTokenJwt servicoTokenJwt,
    IUnitOfWork unitOfWork)
{
    public async Task<AuthResponse> ExecutarAsync(
        RegistrarUsuarioRequest request,
        CancellationToken cancellationToken = default)
    {
        var emailExistente = await usuarioRepositorio.ObterPorEmailAsync(request.Email, cancellationToken);
        if (emailExistente is not null)
            throw new RegraNegocioException("Já existe um usuário cadastrado com este e-mail.");

        var documentoExistente = await usuarioRepositorio.ObterPorDocumentoAsync(request.Documento, cancellationToken);
        if (documentoExistente is not null)
            throw new RegraNegocioException("Já existe um usuário cadastrado com este documento ou matrícula.");

        if (string.IsNullOrWhiteSpace(request.Senha) || request.Senha.Length < 6)
            throw new RegraNegocioException("A senha deve conter no mínimo 6 caracteres.");

        var senhaHash = criptografiaSenha.GerarHash(request.Senha);

        // Cadastro público sempre nasce como Participante; promoção para Administrador é restrita e auditável.
        var usuario = new Usuario(
            request.NomeCompleto,
            request.Email,
            request.Documento,
            senhaHash,
            EnumPerfilUsuario.Participante);

        await usuarioRepositorio.AdicionarAsync(usuario, cancellationToken);
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);

        var token = servicoTokenJwt.GerarToken(usuario);

        return new AuthResponse(usuario.Id, usuario.NomeCompleto, usuario.Email, usuario.Perfil, token);
    }
}