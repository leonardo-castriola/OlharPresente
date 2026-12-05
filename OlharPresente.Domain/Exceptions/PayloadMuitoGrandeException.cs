namespace OlharPresente.Domain.Exceptions;

public class PayloadMuitoGrandeException(string mensagem) : Exception(mensagem);
