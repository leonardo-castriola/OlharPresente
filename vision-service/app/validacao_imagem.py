from dataclasses import dataclass
import os
import struct


CONTENT_TYPES_PERMITIDOS = frozenset({"image/jpeg", "image/png", "image/webp"})

_MARCADORES_SOF_JPEG = frozenset({
    0xC0, 0xC1, 0xC2, 0xC3,
    0xC5, 0xC6, 0xC7,
    0xC9, 0xCA, 0xCB,
    0xCD, 0xCE, 0xCF,
})


class ErroValidacaoImagem(Exception):
    def __init__(self, status_code: int, mensagem: str) -> None:
        super().__init__(mensagem)
        self.status_code = status_code
        self.mensagem = mensagem


@dataclass(frozen=True)
class LimitesImagem:
    max_image_bytes: int = 5 * 1024 * 1024  # 5 MB
    min_dim: int = 160
    max_dim: int = 4096
    max_pixels: int = 16_000_000  # 16 MP
    max_inference_dim: int = 1280
    max_concurrent_inferences: int = 2
    inference_timeout_seconds: float = 10.0
    queue_acquire_timeout_seconds: float = 5.0

    @classmethod
    def carregar_do_ambiente(cls) -> "LimitesImagem":
        return cls(
            max_image_bytes=max(1024, int(os.getenv("MAX_IMAGE_BYTES", str(5 * 1024 * 1024)))),
            min_dim=max(1, int(os.getenv("MIN_IMAGE_DIM", "160"))),
            max_dim=max(160, int(os.getenv("MAX_IMAGE_DIM", "4096"))),
            max_pixels=max(25_600, int(os.getenv("MAX_IMAGE_PIXELS", "16000000"))),
            max_inference_dim=max(320, int(os.getenv("MAX_INFERENCE_DIM", "1280"))),
            max_concurrent_inferences=max(1, int(os.getenv("MAX_CONCURRENT_INFERENCES", "2"))),
            inference_timeout_seconds=max(0.5, float(os.getenv("INFERENCE_TIMEOUT_SECONDS", "10.0"))),
            queue_acquire_timeout_seconds=max(0.1, float(os.getenv("QUEUE_ACQUIRE_TIMEOUT_SECONDS", "5.0"))),
        )


def normalizar_content_type(content_type: str | None) -> str:
    if not content_type:
        return ""
    return content_type.split(";", 1)[0].strip().lower()


def detectar_formato_por_assinatura(dados: bytes) -> str | None:
    if len(dados) >= 3 and dados[0:3] == b"\xff\xd8\xff":
        return "image/jpeg"

    if len(dados) >= 8 and dados[0:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"

    if len(dados) >= 12 and dados[0:4] == b"RIFF" and dados[8:12] == b"WEBP":
        return "image/webp"

    return None


def _extrair_dimensoes_png(dados: bytes) -> tuple[int, int] | None:
    if len(dados) < 24 or dados[12:16] != b"IHDR":
        return None
    largura, altura = struct.unpack(">II", dados[16:24])
    return int(largura), int(altura)


def _extrair_dimensoes_webp(dados: bytes) -> tuple[int, int] | None:
    if len(dados) < 30:
        return None

    chunk_tipo = dados[12:16]
    if chunk_tipo == b"VP8 " and dados[23:26] == b"\x9d\x01\x2a":
        largura_bruta, altura_bruta = struct.unpack("<HH", dados[26:30])
        return largura_bruta & 0x3FFF, altura_bruta & 0x3FFF

    if chunk_tipo == b"VP8L" and len(dados) >= 25 and dados[20] == 0x2F:
        bits = struct.unpack("<I", dados[21:25])[0]
        largura = (bits & 0x3FFF) + 1
        altura = ((bits >> 14) & 0x3FFF) + 1
        return largura, altura

    if chunk_tipo == b"VP8X" and len(dados) >= 30:
        largura = 1 + int.from_bytes(dados[24:27], "little")
        altura = 1 + int.from_bytes(dados[27:30], "little")
        return largura, altura

    return None


def _extrair_dimensoes_jpeg(dados: bytes) -> tuple[int, int] | None:
    tamanho = len(dados)
    if tamanho < 4 or dados[0:2] != b"\xff\xd8":
        return None

    indice = 2
    while indice < tamanho:
        # Avança até o próximo marcador 0xFF
        while indice < tamanho and dados[indice] != 0xFF:
            indice += 1
        while indice < tamanho and dados[indice] == 0xFF:
            indice += 1
        if indice >= tamanho:
            break

        marcador = dados[indice]
        indice += 1

        # Marcadores sem payload ou fim de imagem / início dos dados comprimidos
        if marcador in (0xD8, 0xD9, 0xDA):
            break
        if marcador == 0x01 or (0xD0 <= marcador <= 0xD7):
            continue

        if indice + 2 > tamanho:
            break
        comprimento = struct.unpack(">H", dados[indice:indice + 2])[0]
        if comprimento < 2 or indice + comprimento > tamanho:
            break

        if marcador in _MARCADORES_SOF_JPEG:
            if indice + 7 > tamanho:
                return None
            altura, largura = struct.unpack(">HH", dados[indice + 3:indice + 7])
            return int(largura), int(altura)

        indice += comprimento

    return None


def extrair_dimensoes_cabecalho(dados: bytes, formato: str) -> tuple[int, int] | None:
    if formato == "image/png":
        return _extrair_dimensoes_png(dados)
    if formato == "image/webp":
        return _extrair_dimensoes_webp(dados)
    if formato == "image/jpeg":
        return _extrair_dimensoes_jpeg(dados)
    return None


def validar_dimensoes(largura: int, altura: int, limites: LimitesImagem) -> None:
    if largura < limites.min_dim or altura < limites.min_dim:
        raise ErroValidacaoImagem(
            400,
            f"Dimensões da imagem muito pequenas ({largura}x{altura}). Mínimo exigido: {limites.min_dim}x{limites.min_dim} px.",
        )

    if largura > limites.max_dim or altura > limites.max_dim or (largura * altura) > limites.max_pixels:
        raise ErroValidacaoImagem(
            400,
            f"Dimensões da imagem excedem o limite permitido (máximo {limites.max_dim}x{limites.max_dim} px ou {limites.max_pixels // 1_000_000} MP).",
        )


def validar_imagem_bytes(
    dados: bytes,
    content_type: str | None,
    limites: LimitesImagem,
) -> tuple[str, tuple[int, int] | None]:
    if not dados:
        raise ErroValidacaoImagem(400, "O arquivo enviado está vazio.")

    if len(dados) > limites.max_image_bytes:
        limite_mb = round(limites.max_image_bytes / (1024 * 1024), 1)
        raise ErroValidacaoImagem(
            413,
            f"A imagem excede o tamanho máximo permitido de {limite_mb:g} MB.",
        )

    mime = normalizar_content_type(content_type)
    if mime not in CONTENT_TYPES_PERMITIDOS:
        raise ErroValidacaoImagem(
            400,
            "Formato de imagem não suportado. Envie JPEG, PNG ou WebP.",
        )

    formato_real = detectar_formato_por_assinatura(dados)
    if formato_real is None:
        raise ErroValidacaoImagem(
            400,
            "O conteúdo enviado não corresponde a uma imagem válida (JPEG, PNG ou WebP).",
        )

    if formato_real != mime:
        raise ErroValidacaoImagem(
            400,
            f"O conteúdo real da imagem ({formato_real}) não corresponde ao Content-Type informado ({mime}).",
        )

    dimensoes = extrair_dimensoes_cabecalho(dados, formato_real)
    if dimensoes is not None:
        validar_dimensoes(dimensoes[0], dimensoes[1], limites)

    return formato_real, dimensoes
