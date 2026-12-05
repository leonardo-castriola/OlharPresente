using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Application.Security;

public sealed class ValidadorImagemUpload(LimitesUploadImagemOptions? opcoes = null)
{
    private readonly LimitesUploadImagemOptions _opcoes = opcoes ?? new LimitesUploadImagemOptions();

    public void Validar(Stream? fluxo, long tamanhoBytes, string? contentType)
    {
        if (fluxo is null || tamanhoBytes <= 0)
            throw new RegraNegocioException("É necessário enviar uma imagem facial válida.");

        var limite = _opcoes.TamanhoMaximoBytes > 0
            ? _opcoes.TamanhoMaximoBytes
            : LimitesUploadImagemOptions.TamanhoMaximoBytesPadrao;

        if (tamanhoBytes > limite)
        {
            var limiteMb = Math.Round(limite / (1024.0 * 1024.0), 1);
            throw new PayloadMuitoGrandeException(
                $"A imagem enviada excede o tamanho máximo permitido de {limiteMb:0.#} MB.");
        }

        var mimeNormalizado = NormalizarContentType(contentType);
        var permitidos = _opcoes.ContentTypesPermitidos is { Length: > 0 }
            ? _opcoes.ContentTypesPermitidos
            : ["image/jpeg", "image/png", "image/webp"];

        if (string.IsNullOrEmpty(mimeNormalizado) ||
            !permitidos.Any(p => string.Equals(p.Trim(), mimeNormalizado, StringComparison.OrdinalIgnoreCase)))
        {
            throw new RegraNegocioException(
                "Formato de imagem não suportado. Envie uma imagem JPEG, PNG ou WebP.");
        }

        if (!fluxo.CanSeek)
            throw new RegraNegocioException("Não foi possível inspecionar o conteúdo da imagem enviada.");

        var posicaoOriginal = fluxo.Position;
        var cabecalho = new byte[12];
        var totalLido = 0;

        while (totalLido < cabecalho.Length)
        {
            var lido = fluxo.Read(cabecalho, totalLido, cabecalho.Length - totalLido);
            if (lido == 0)
                break;
            totalLido += lido;
        }

        fluxo.Position = posicaoOriginal;

        if (totalLido == 0)
            throw new RegraNegocioException("O arquivo de imagem enviado está vazio.");

        var formatoDetectado = DetectarFormatoPorAssinatura(cabecalho.AsSpan(0, totalLido));
        if (formatoDetectado is null)
        {
            throw new RegraNegocioException(
                "O conteúdo do arquivo não corresponde a uma imagem válida (JPEG, PNG ou WebP).");
        }

        if (!string.Equals(formatoDetectado, mimeNormalizado, StringComparison.OrdinalIgnoreCase))
        {
            throw new RegraNegocioException(
                $"O conteúdo real do arquivo ({formatoDetectado}) não corresponde ao tipo informado ({mimeNormalizado}).");
        }
    }

    public static string? DetectarFormatoPorAssinatura(ReadOnlySpan<byte> cabecalho)
    {
        // JPEG: FF D8 FF
        if (cabecalho.Length >= 3 &&
            cabecalho[0] == 0xFF &&
            cabecalho[1] == 0xD8 &&
            cabecalho[2] == 0xFF)
        {
            return "image/jpeg";
        }

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (cabecalho.Length >= 8 &&
            cabecalho[0] == 0x89 &&
            cabecalho[1] == 0x50 &&
            cabecalho[2] == 0x4E &&
            cabecalho[3] == 0x47 &&
            cabecalho[4] == 0x0D &&
            cabecalho[5] == 0x0A &&
            cabecalho[6] == 0x1A &&
            cabecalho[7] == 0x0A)
        {
            return "image/png";
        }

        // WebP: RIFF .... WEBP
        if (cabecalho.Length >= 12 &&
            cabecalho[0] == (byte)'R' &&
            cabecalho[1] == (byte)'I' &&
            cabecalho[2] == (byte)'F' &&
            cabecalho[3] == (byte)'F' &&
            cabecalho[8] == (byte)'W' &&
            cabecalho[9] == (byte)'E' &&
            cabecalho[10] == (byte)'B' &&
            cabecalho[11] == (byte)'P')
        {
            return "image/webp";
        }

        return null;
    }

    private static string NormalizarContentType(string? contentType)
    {
        if (string.IsNullOrWhiteSpace(contentType))
            return string.Empty;

        var indicePontoVirgula = contentType.IndexOf(';');
        var tipo = indicePontoVirgula >= 0 ? contentType[..indicePontoVirgula] : contentType;
        return tipo.Trim().ToLowerInvariant();
    }
}
