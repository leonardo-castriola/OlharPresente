using OlharPresente.Application.Interfaces;

namespace OlharPresente.Infrastructure.Security;

public class ServicoCriptografiaSenha : IServicoCriptografiaSenha
{
    public string GerarHash(string senhaPlana)
        => BCrypt.Net.BCrypt.HashPassword(senhaPlana);

    public bool VerificarSenha(string senhaPlana, string senhaHash)
        => BCrypt.Net.BCrypt.Verify(senhaPlana, senhaHash);
}