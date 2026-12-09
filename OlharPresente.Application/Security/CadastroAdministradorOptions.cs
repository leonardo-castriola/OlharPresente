namespace OlharPresente.Application.Security;

public sealed class CadastroAdministradorOptions
{
    public const string Secao = "CadastroAdministrador";

    /// <summary>
    /// Código de autorização exigido para cadastro na área de administradores.
    /// Quando vazio (padrão seguro em produção), o autocadastro administrativo fica desabilitado.
    /// </summary>
    public string CodigoAutorizacao { get; set; } = string.Empty;
}
