using OlharPresente.Application.Security;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.TestesUnitarios.Security;

public class ValidadorImagemUploadTests
{
    private readonly ValidadorImagemUpload _validador = new();

    [Fact]
    public void Validar_DeveFalhar_QuandoImagemEstiverVazia()
    {
        using var stream = new MemoryStream();

        var erro = Assert.Throws<RegraNegocioException>(() => _validador.Validar(stream, 0, "image/jpeg"));

        Assert.Contains("imagem facial", erro.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Validar_DeveFalharComPayloadMuitoGrande_QuandoExcederLimiteDe5Mb()
    {
        var bytesJpeg = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10 };
        using var stream = new MemoryStream(bytesJpeg);
        var tamanhoAcimaDoLimite = LimitesUploadImagemOptions.TamanhoMaximoBytesPadrao + 1;

        var erro = Assert.Throws<PayloadMuitoGrandeException>(
            () => _validador.Validar(stream, tamanhoAcimaDoLimite, "image/jpeg"));

        Assert.Contains("tamanho máximo", erro.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Theory]
    [InlineData("application/pdf")]
    [InlineData("image/gif")]
    [InlineData("text/plain")]
    [InlineData("")]
    [InlineData(null)]
    public void Validar_DeveFalhar_QuandoContentTypeNaoForPermitido(string? contentType)
    {
        var bytesJpeg = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10 };
        using var stream = new MemoryStream(bytesJpeg);

        var erro = Assert.Throws<RegraNegocioException>(
            () => _validador.Validar(stream, bytesJpeg.Length, contentType));

        Assert.Contains("Formato de imagem não suportado", erro.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Validar_DeveFalhar_QuandoArquivoTextoForDisfarcadoDeJpeg()
    {
        var textoFalso = "isto nao e uma imagem jpeg"u8.ToArray();
        using var stream = new MemoryStream(textoFalso);

        var erro = Assert.Throws<RegraNegocioException>(
            () => _validador.Validar(stream, textoFalso.Length, "image/jpeg"));

        Assert.Contains("conteúdo do arquivo não corresponde", erro.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Validar_DeveFalhar_QuandoAssinaturaBinariaDivergirDoContentType()
    {
        var cabecalhoPng = new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00 };
        using var stream = new MemoryStream(cabecalhoPng);

        var erro = Assert.Throws<RegraNegocioException>(
            () => _validador.Validar(stream, cabecalhoPng.Length, "image/jpeg"));

        Assert.Contains("não corresponde ao tipo informado", erro.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Validar_DeveAceitarJpegValidoERebobinarStream()
    {
        var cabecalhoJpeg = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46 };
        using var stream = new MemoryStream(cabecalhoJpeg);

        _validador.Validar(stream, cabecalhoJpeg.Length, "image/jpeg");

        Assert.Equal(0, stream.Position);
    }

    [Fact]
    public void Validar_DeveAceitarPngValidoERebobinarStream()
    {
        var cabecalhoPng = new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00 };
        using var stream = new MemoryStream(cabecalhoPng);

        _validador.Validar(stream, cabecalhoPng.Length, "image/png");

        Assert.Equal(0, stream.Position);
    }

    [Fact]
    public void Validar_DeveAceitarWebPValidoERebobinarStream()
    {
        var cabecalhoWebP = "RIFF\x24\x00\x00\x00WEBPVP8 "u8.ToArray();
        using var stream = new MemoryStream(cabecalhoWebP);

        _validador.Validar(stream, cabecalhoWebP.Length, "image/webp");

        Assert.Equal(0, stream.Position);
    }
}
