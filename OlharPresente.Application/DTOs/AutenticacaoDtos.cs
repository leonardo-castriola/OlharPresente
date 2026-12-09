using OlharPresente.Domain.Enums;

namespace OlharPresente.Application.DTOs;

public record RegistrarUsuarioRequest(
    string NomeCompleto,
    string Email,
    string Documento,
    string Senha);

public record RegistrarAdministradorRequest(
    string NomeCompleto,
    string Email,
    string Documento,
    string Senha,
    string CodigoAutorizacao);

public record AlterarPerfilUsuarioRequest(
    EnumPerfilUsuario NovoPerfil);

public record UsuarioPerfilResponse(
    Guid UsuarioId,
    string NomeCompleto,
    string Email,
    EnumPerfilUsuario Perfil);

public record LoginRequest(
    string Email,
    string Senha);

public record AuthResponse(
    Guid UsuarioId,
    string NomeCompleto,
    string Email,
    EnumPerfilUsuario Perfil,
    string Token);