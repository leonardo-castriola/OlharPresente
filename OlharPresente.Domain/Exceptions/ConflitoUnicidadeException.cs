namespace OlharPresente.Domain.Exceptions;

public class ConflitoUnicidadeException(
    string mensagem,
    string? nomeRestricao = null,
    Exception? innerException = null)
    : Exception(mensagem, innerException)
{
    public string? NomeRestricao { get; } = nomeRestricao;
}
