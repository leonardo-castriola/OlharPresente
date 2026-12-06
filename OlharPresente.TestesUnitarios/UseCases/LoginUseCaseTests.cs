using System.Reflection;
using NSubstitute;
using OlharPresente.Application.DTOs;
using OlharPresente.Application.Interfaces;
using OlharPresente.Application.UseCases.Autenticacao;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.TestesUnitarios.UseCases;

public class LoginUseCaseTests
{
    private readonly IUsuarioRepositorio _usuarioRepositorio = Substitute.For<IUsuarioRepositorio>();
    private readonly IServicoCriptografiaSenha _criptografia = Substitute.For<IServicoCriptografiaSenha>();
    private readonly IServicoTokenJwt _tokenJwt = Substitute.For<IServicoTokenJwt>();

    [Fact]
    public async Task ExecutarAsync_ComCredenciaisValidas_DeveRetornarTokenEDadosDoUsuario()
    {
        var usuario = new Usuario("Ana Costa", "ana@teste.com", "12345678900", "hash-valido", EnumPerfilUsuario.Administrador);
        _usuarioRepositorio.ObterPorEmailAsync("ana@teste.com", Arg.Any<CancellationToken>()).Returns(usuario);
        _criptografia.VerificarSenha("Senha123!", "hash-valido").Returns(true);
        _tokenJwt.GerarToken(usuario).Returns("jwt-token-valido");

        var useCase = new LoginUseCase(_usuarioRepositorio, _criptografia, _tokenJwt);

        var resposta = await useCase.ExecutarAsync(new LoginRequest("  ana@teste.com  ", "Senha123!"));

        Assert.Equal(usuario.Id, resposta.UsuarioId);
        Assert.Equal("Ana Costa", resposta.NomeCompleto);
        Assert.Equal("ana@teste.com", resposta.Email);
        Assert.Equal(EnumPerfilUsuario.Administrador, resposta.Perfil);
        Assert.Equal("jwt-token-valido", resposta.Token);
    }

    [Theory]
    [InlineData("", "Senha123!")]
    [InlineData("ana@teste.com", "")]
    [InlineData("   ", "   ")]
    public async Task ExecutarAsync_QuandoEmailOuSenhaVazios_DeveLancarRegraNegocioException(string email, string senha)
    {
        var useCase = new LoginUseCase(_usuarioRepositorio, _criptografia, _tokenJwt);

        var ex = await Assert.ThrowsAsync<RegraNegocioException>(() =>
            useCase.ExecutarAsync(new LoginRequest(email, senha)));

        Assert.Contains("obrigatórios", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoUsuarioNaoExisteOuSenhaIncorreta_DeveLancarRegraNegocioException()
    {
        var usuario = new Usuario("Ana Costa", "ana@teste.com", "12345678900", "hash-valido", EnumPerfilUsuario.Participante);
        _usuarioRepositorio.ObterPorEmailAsync("naoexiste@teste.com", Arg.Any<CancellationToken>()).Returns((Usuario?)null);
        _usuarioRepositorio.ObterPorEmailAsync("ana@teste.com", Arg.Any<CancellationToken>()).Returns(usuario);
        _criptografia.VerificarSenha("Errada123", "hash-valido").Returns(false);

        var useCase = new LoginUseCase(_usuarioRepositorio, _criptografia, _tokenJwt);

        await Assert.ThrowsAsync<RegraNegocioException>(() =>
            useCase.ExecutarAsync(new LoginRequest("naoexiste@teste.com", "Senha123!")));

        var ex = await Assert.ThrowsAsync<RegraNegocioException>(() =>
            useCase.ExecutarAsync(new LoginRequest("ana@teste.com", "Errada123")));

        Assert.Contains("inválidos", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoUsuarioEstaInativo_DeveLancarRegraNegocioException()
    {
        var usuario = new Usuario("Ana Costa", "ana@teste.com", "12345678900", "hash-valido", EnumPerfilUsuario.Participante);
        typeof(Usuario).GetProperty(nameof(Usuario.Ativo), BindingFlags.Instance | BindingFlags.Public)!
            .SetValue(usuario, false);

        _usuarioRepositorio.ObterPorEmailAsync("ana@teste.com", Arg.Any<CancellationToken>()).Returns(usuario);
        _criptografia.VerificarSenha("Senha123!", "hash-valido").Returns(true);

        var useCase = new LoginUseCase(_usuarioRepositorio, _criptografia, _tokenJwt);

        var ex = await Assert.ThrowsAsync<RegraNegocioException>(() =>
            useCase.ExecutarAsync(new LoginRequest("ana@teste.com", "Senha123!")));

        Assert.Contains("inativo", ex.Message, StringComparison.OrdinalIgnoreCase);
    }
}
