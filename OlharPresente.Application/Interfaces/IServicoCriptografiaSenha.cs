namespace OlharPresente.Application.Interfaces;

public interface IServicoCriptografiaSenha
{
    string GerarHash(string senhaPlana);
    bool VerificarSenha(string senhaPlana, string senhaHash);
}