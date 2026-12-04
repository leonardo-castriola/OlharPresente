using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Api.Extensions;

public static class ClaimsPrincipalExtensions
{
    public static Guid ObterUsuarioId(this ClaimsPrincipal user)
    {
        var claim = user.FindFirst(ClaimTypes.NameIdentifier)
            ?? user.FindFirst(JwtRegisteredClaimNames.Sub);

        if (claim is null || !Guid.TryParse(claim.Value, out var usuarioId))
            throw new RegraNegocioException("Identificador de usuário inválido no token.");

        return usuarioId;
    }
}