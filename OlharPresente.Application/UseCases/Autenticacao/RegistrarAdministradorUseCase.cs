using System.Security.Cryptography;
using System.Text;
using OlharPresente.Application.DTOs;
using OlharPresente.Application.Interfaces;
using OlharPresente.Application.Security;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Application.UseCases.Autenticacao;

public class RegistrarAdministradorUseCase(
    IUsuarioRepositorio usuarioRepositorio,
    IServicoCriptografiaSenha criptografiaSenha,
    IServicoTokenJwt servicoTokenJwt,
    IUnitOfWork unitOfWork,
    CadastroAdministradorOptions opcoes)
{
    public async Task<AuthResponse> ExecutarAsync(
        RegistrarAdministradorRequest request,
        CancellationToken cancellationToken = default)
    {
        var codigoConfigurado = opcoes.CodigoAutorizacao?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(codigoConfigurado))
        {
            throw new RegraNegocioException(
                "O cadastro de novos administradores não está habilitado neste ambiente.");
        }

        var codigoInformado = request.CodigoAutorizacao?.Trim() ?? string.Empty;
        if (!CompararCodigoTempoConstante(codigoInformado, codigoConfigurado))
        {
            throw new RegraNegocioException("Código de autorização administrativo inválido.");
        }

        var emailExistente = await usuarioRepositorio.ObterPorEmailAsync(request.Email, cancellationToken);
        if (emailExistente is not null)
            throw new RegraNegocioException("Já existe um usuário cadastrado com este e-mail.");

        var documentoExistente = await usuarioRepositorio.ObterPorDocumentoAsync(request.Documento, cancellationToken);
        if (documentoExistente is not null)
            throw new RegraNegocioException("Já existe um usuário cadastrado com este documento ou matrícula.");

        if (string.IsNullOrWhiteSpace(request.Senha) || request.Senha.Length < 6)
            throw new RegraNegocioException("A senha deve conter no mínimo 6 caracteres.");

        var senhaHash = criptografiaSenha.GerarHash(request.Senha);

        var usuario = new Usuario(
            request.NomeCompleto,
            request.Email,
            request.Documento,
            senhaHash,
            EnumPerfilUsuario.Administrador);

        await usuarioRepositorio.AdicionarAsync(usuario, cancellationToken);
        await unitOfWork.SalvarAlteracoesAsync(cancellationToken);

        var token = servicoTokenJwt.GerarToken(usuario);

        return new AuthResponse(usuario.Id, usuario.NomeCompleto, usuario.Email, usuario.Perfil, token);
    }

    private static bool CompararCodigoTempoConstante(string informado, string configurado)
    {
        if (string.IsNullOrEmpty(informado) || string.IsNullOrEmpty(configurado))
            return false;

        var hashInformado = SHA256.HashData(Encoding.UTF8.GetBytes(informado));
        var hashConfigurado = SHA256.HashData(Encoding.UTF8.GetBytes(configurado));
        return CryptographicOperations.FixedTimeEquals(hashInformado, hashConfigurado);
    }
}
