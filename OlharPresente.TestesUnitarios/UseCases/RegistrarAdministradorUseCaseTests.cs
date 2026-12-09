using NSubstitute;
using OlharPresente.Application.DTOs;
using OlharPresente.Application.Interfaces;
using OlharPresente.Application.Security;
using OlharPresente.Application.UseCases.Autenticacao;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.TestesUnitarios.UseCases;

public class RegistrarAdministradorUseCaseTests
{
    private readonly IUsuarioRepositorio _usuarioRepositorio = Substitute.For<IUsuarioRepositorio>();
    private readonly IServicoCriptografiaSenha _criptografia = Substitute.For<IServicoCriptografiaSenha>();
    private readonly IServicoTokenJwt _tokenJwt = Substitute.For<IServicoTokenJwt>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();

    [Fact]
    public async Task ExecutarAsync_QuandoCodigoNaoConfigurado_DeveBloquearCadastroAdministrativo()
    {
        var useCase = CriarUseCase(codigoConfigurado: "");

        var ex = await Assert.ThrowsAsync<RegraNegocioException>(() => useCase.ExecutarAsync(
            new RegistrarAdministradorRequest("Admin Novo", "admin2@teste.com", "11122233344", "Senha123!", "QUALQUER")));

        Assert.Contains("não está habilitado", ex.Message, StringComparison.OrdinalIgnoreCase);
        await _usuarioRepositorio.DidNotReceiveWithAnyArgs().AdicionarAsync(default!, default);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoCodigoInvalido_DeveLancarRegraNegocioException()
    {
        var useCase = CriarUseCase(codigoConfigurado: "SEGREDO-ADMIN-2026");

        var ex = await Assert.ThrowsAsync<RegraNegocioException>(() => useCase.ExecutarAsync(
            new RegistrarAdministradorRequest("Admin Novo", "admin2@teste.com", "11122233344", "Senha123!", "ERRADO")));

        Assert.Contains("Código de autorização administrativo inválido", ex.Message);
        await _usuarioRepositorio.DidNotReceiveWithAnyArgs().AdicionarAsync(default!, default);
    }

    [Fact]
    public async Task ExecutarAsync_QuandoCodigoValido_DeveCriarAdministradorEPersistir()
    {
        var useCase = CriarUseCase(codigoConfigurado: "SEGREDO-ADMIN-2026");
        Usuario? usuarioSalvo = null;

        _usuarioRepositorio.ObterPorEmailAsync("admin.novo@teste.com", Arg.Any<CancellationToken>())
            .Returns((Usuario?)null);
        _usuarioRepositorio.ObterPorDocumentoAsync("99988877766", Arg.Any<CancellationToken>())
            .Returns((Usuario?)null);
        _criptografia.GerarHash("SenhaForte123!").Returns("hash-seguro");
        _usuarioRepositorio.AdicionarAsync(Arg.Do<Usuario>(u => usuarioSalvo = u), Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);
        _tokenJwt.GerarToken(Arg.Any<Usuario>()).Returns("jwt-admin");

        var resposta = await useCase.ExecutarAsync(new RegistrarAdministradorRequest(
            "Maria Admin",
            "admin.novo@teste.com",
            "99988877766",
            "SenhaForte123!",
            "  SEGREDO-ADMIN-2026  "));

        Assert.NotNull(usuarioSalvo);
        Assert.Equal(EnumPerfilUsuario.Administrador, usuarioSalvo!.Perfil);
        Assert.Equal(EnumPerfilUsuario.Administrador, resposta.Perfil);
        Assert.Equal("jwt-admin", resposta.Token);
        await _unitOfWork.Received(1).SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ExecutarAsync_QuandoEmailJaExisteOuSenhaCurta_DeveLancarRegraNegocioException()
    {
        var useCase = CriarUseCase(codigoConfigurado: "SEGREDO-ADMIN-2026");
        var existente = new Usuario("Existente", "dup@teste.com", "12345678900", "hash", EnumPerfilUsuario.Participante);
        _usuarioRepositorio.ObterPorEmailAsync("dup@teste.com", Arg.Any<CancellationToken>()).Returns(existente);

        await Assert.ThrowsAsync<RegraNegocioException>(() => useCase.ExecutarAsync(
            new RegistrarAdministradorRequest("Novo", "dup@teste.com", "99999999999", "Senha123!", "SEGREDO-ADMIN-2026")));

        _usuarioRepositorio.ObterPorEmailAsync("ok@teste.com", Arg.Any<CancellationToken>()).Returns((Usuario?)null);
        _usuarioRepositorio.ObterPorDocumentoAsync("88888888888", Arg.Any<CancellationToken>()).Returns((Usuario?)null);

        await Assert.ThrowsAsync<RegraNegocioException>(() => useCase.ExecutarAsync(
            new RegistrarAdministradorRequest("Novo", "ok@teste.com", "88888888888", "123", "SEGREDO-ADMIN-2026")));
    }

    private RegistrarAdministradorUseCase CriarUseCase(string codigoConfigurado)
        => new(
            _usuarioRepositorio,
            _criptografia,
            _tokenJwt,
            _unitOfWork,
            new CadastroAdministradorOptions { CodigoAutorizacao = codigoConfigurado });
}
