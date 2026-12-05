namespace OlharPresente.Application.Security;

public sealed class LimitesUploadImagemOptions
{
    public const string Secao = "UploadImagem";
    public const long TamanhoMaximoBytesPadrao = 5 * 1024 * 1024; // 5 MB

    public long TamanhoMaximoBytes { get; set; } = TamanhoMaximoBytesPadrao;

    public string[] ContentTypesPermitidos { get; set; } =
    [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];
}
