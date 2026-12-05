using System.Text.Json;
using NSubstitute;
using OlharPresente.Application.DTOs;
using OlharPresente.Application.Interfaces;
using OlharPresente.Application.UseCases.Autenticacao;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.TestesUnitarios.UseCases;

public class RegistrarUsuarioUseCaseTests
{
    private readonly IUsuarioRepositorio _usuarioRepositorio = Substitute.For<IUsuarioRepositorio>();
    private readonly IServicoCriptografiaSenha _criptografia = Substitute.For<IServicoCriptografiaSenha>();
    private readonly IServicoTokenJwt _tokenJwt = Substitute.For<IServicoTokenJwt>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly RegistrarUsuarioUseCase _useCase;

    public RegistrarUsuarioUseCaseTests()
    {
        _useCase = new RegistrarUsuarioUseCase(
            _usuarioRepositorio,
            _criptografia,
            _tokenJwt,
            _unitOfWork);
    }

    [Fact]
    public async Task ExecutarAsync_CadastroPublicoComPayloadTentandoPerfilAdmin_DeveCriarSempreComoParticipante()
    {
        // Arrange: simula JSON malicioso enviando "perfil": 1 (Administrador)
        const string payloadMalicioso = """
            {
              "nomeCompleto": "Visitante Teste",
              "email": "visitante@teste.com",
              "documento": "12345678901",
              "senha": "senha_segura_123",
              "perfil": 1
            }
            """;

        var request = JsonSerializer.Deserialize<RegistrarUsuarioRequest>(
            payloadMalicioso,
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;

        _usuarioRepositorio.ObterPorEmailAsync(request.Email, Arg.Any<CancellationToken>())
            .Returns((Usuario?)null);
        _usuarioRepositorio.ObterPorDocumentoAsync(request.Documento, Arg.Any<CancellationToken>())
            .Returns((Usuario?)null);
        _criptografia.GerarHash(request.Senha).Returns("hash_bcrypt");
        _tokenJwt.GerarToken(Arg.Any<Usuario>()).Returns("jwt_participante");

        Usuario? usuarioPersistido = null;
        _ = _usuarioRepositorio.AdicionarAsync(
            Arg.Do<Usuario>(u => usuarioPersistido = u),
            Arg.Any<CancellationToken>());

        // Act
        var resposta = await _useCase.ExecutarAsync(request);

        // Assert
        Assert.NotNull(usuarioPersistido);
        Assert.Equal(EnumPerfilUsuario.Participante, usuarioPersistido!.Perfil);
        Assert.Equal(EnumPerfilUsuario.Participante, resposta.Perfil);
        Assert.Equal("jwt_participante", resposta.Token);
        _tokenJwt.Received(1).GerarToken(Arg.Is<Usuario>(u => u.Perfil == EnumPerfilUsuario.Participante));
    }

    [Fact]
    public async Task AlterarPerfil_AdministradorPromoveParticipante_DeveAtualizarPerfilESalvar()
    {
        // Arrange
        var operadorId = Guid.NewGuid();
        var participante = new Usuario("Maria Silva", "maria@teste.com", "99988877766", "hash", EnumPerfilUsuario.Participante);
        _usuarioRepositorio.ObterPorIdAsync(participante.Id, Arg.Any<CancellationToken>()).Returns(participante);

        var useCase = new AlterarPerfilUsuarioUseCase(_usuarioRepositorio, _unitOfWork);

        // Act
        var resposta = await useCase.ExecutarAsync(
            operadorId,
            participante.Id,
            new AlterarPerfilUsuarioRequest(EnumPerfilUsuario.Administrador));

        // Assert
        Assert.Equal(EnumPerfilUsuario.Administrador, resposta.Perfil);
        Assert.Equal(EnumPerfilUsuario.Administrador, participante.Perfil);
        await _unitOfWork.Received(1).SalvarAlteracoesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task AlterarPerfil_AdministradorTentandoRemoverProprioPerfil_DeveLancarRegraNegocioException()
    {
        // Arrange
        var adminId = Guid.NewGuid();
        var useCase = new AlterarPerfilUsuarioUseCase(_usuarioRepositorio, _unitOfWork);

        // Act & Assert
        await Assert.ThrowsAsync<RegraNegocioException>(() =>
            useCase.ExecutarAsync(
                adminId,
                adminId,
                new AlterarPerfilUsuarioRequest(EnumPerfilUsuario.Participante)));
    }
}
