using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using OlharPresente.Application.Interfaces;
using OlharPresente.Domain.Entities;

namespace OlharPresente.Infrastructure.Security;

public class ServicoTokenJwt(IConfiguration configuration) : IServicoTokenJwt
{
    public string GerarToken(Usuario usuario)
    {
        var chaveSecreta = configuration["Jwt:ChaveSecreta"]
            ?? throw new InvalidOperationException("Chave secreta JWT não configurada.");

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(chaveSecreta));
        var credenciais = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, usuario.Id.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, usuario.Email),
            new Claim(ClaimTypes.Name, usuario.NomeCompleto),
            new Claim(ClaimTypes.Role, usuario.Perfil.ToString())
        };

        var token = new JwtSecurityToken(
            issuer: configuration["Jwt:Emissor"],
            audience: configuration["Jwt:Audiencia"],
            claims: claims,
            expires: DateTime.UtcNow.AddHours(8),
            signingCredentials: credenciais);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}