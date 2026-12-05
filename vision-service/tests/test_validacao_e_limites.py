import asyncio
import struct
import threading
import time
import cv2
import httpx
import numpy as np
import pytest

from app import main
from app.motor_facial import redimensionar_se_necessario
from app.schemas import ExtracaoVetorResponse
from app.validacao_imagem import (
    ErroValidacaoImagem,
    LimitesImagem,
    extrair_dimensoes_cabecalho,
    validar_imagem_bytes,
)


def _criar_png_valido(largura: int = 320, altura: int = 240) -> bytes:
    img = np.zeros((altura, largura, 3), dtype=np.uint8)
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


def _criar_cabecalho_png_falso(largura: int, altura: int) -> bytes:
    # Cabeçalho PNG com chunk IHDR declarando dimensões arbitrárias (simula decompression bomb)
    assinatura = b"\x89PNG\r\n\x1a\n"
    tamanho_ihdr = struct.pack(">I", 13)
    tipo_ihdr = b"IHDR"
    dados_ihdr = struct.pack(">IIBBBBB", largura, altura, 8, 2, 0, 0, 0)
    crc_falso = b"\x00\x00\x00\x00"
    return assinatura + tamanho_ihdr + tipo_ihdr + dados_ihdr + crc_falso


class _MotorFakeSucesso:
    def __init__(self, atraso_segundos: float = 0.0) -> None:
        self.atraso_segundos = atraso_segundos
        self.chamadas = 0

    def processar_imagem(self, bytes_imagem: bytes) -> ExtracaoVetorResponse:
        self.chamadas += 1
        if self.atraso_segundos > 0:
            time.sleep(self.atraso_segundos)
        return ExtracaoVetorResponse(
            sucesso=True,
            quantidade_rostos=1,
            vetor=[0.01] * 512,
            confianca_deteccao=0.99,
            mensagem="Vetor facial extraído com sucesso.",
        )


@pytest.fixture(autouse=True)
def _restaurar_estado_padrao():
    limites_originais = main.limites
    motor_original = main.motor
    yield
    main.reconfigurar_limites(limites_originais)
    main.motor = motor_original


def test_validar_cabecalho_png_bloqueia_decompression_bomb_antes_de_decodificar():
    png_gigante = _criar_cabecalho_png_falso(8000, 8000)
    assert extrair_dimensoes_cabecalho(png_gigante, "image/png") == (8000, 8000)

    with pytest.raises(ErroValidacaoImagem) as exc:
        validar_imagem_bytes(png_gigante, "image/png", LimitesImagem())

    assert exc.value.status_code == 400
    assert "excedem o limite" in exc.value.mensagem


def test_validar_cabecalho_png_bloqueia_imagem_muito_pequena():
    png_pequeno = _criar_cabecalho_png_falso(64, 64)

    with pytest.raises(ErroValidacaoImagem) as exc:
        validar_imagem_bytes(png_pequeno, "image/png", LimitesImagem())

    assert exc.value.status_code == 400
    assert "muito pequenas" in exc.value.mensagem


def test_redimensionar_se_necessario_reduz_imagem_grande_e_preserva_pequena():
    grande = np.zeros((1920, 2560, 3), dtype=np.uint8)
    reduzida = redimensionar_se_necessario(grande, 1280)
    assert reduzida.shape[:2] == (960, 1280)

    pequena = np.zeros((480, 640, 3), dtype=np.uint8)
    inalterada = redimensionar_se_necessario(pequena, 1280)
    assert inalterada.shape[:2] == (480, 640)


def test_endpoint_rejeita_payload_maior_que_limite_com_413():
    main.reconfigurar_limites(LimitesImagem(max_image_bytes=2048))
    main.motor = _MotorFakeSucesso()

    async def executar():
        transport = httpx.ASGITransport(app=main.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            payload_grande = b"\x89PNG\r\n\x1a\n" + (b"0" * 4096)
            return await client.post(
                "/api/v1/vetores/extrair",
                files={"imagem": ("grande.png", payload_grande, "image/png")},
            )

    resposta = asyncio.run(executar())
    assert resposta.status_code == 413
    assert main.motor.chamadas == 0


def test_endpoint_rejeita_texto_disfarcado_de_jpeg_com_400():
    main.motor = _MotorFakeSucesso()

    async def executar():
        transport = httpx.ASGITransport(app=main.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.post(
                "/api/v1/vetores/extrair",
                files={"imagem": ("falso.jpg", b"texto puro nao e jpeg", "image/jpeg")},
            )

    resposta = asyncio.run(executar())
    assert resposta.status_code == 400
    assert main.motor.chamadas == 0


def test_endpoint_rejeita_imagem_vazia_e_mime_invalido_com_400():
    main.motor = _MotorFakeSucesso()

    async def executar():
        transport = httpx.ASGITransport(app=main.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            r_vazio = await client.post(
                "/api/v1/vetores/extrair",
                files={"imagem": ("vazio.png", b"", "image/png")},
            )
            r_mime = await client.post(
                "/api/v1/vetores/extrair",
                files={"imagem": ("doc.pdf", b"%PDF-1.4", "application/pdf")},
            )
            return r_vazio, r_mime

    r_vazio, r_mime = asyncio.run(executar())
    assert r_vazio.status_code == 400
    assert r_mime.status_code == 400


def test_endpoint_retorna_504_quando_inferencia_excede_timeout():
    main.reconfigurar_limites(
        LimitesImagem(
            inference_timeout_seconds=0.1,
            queue_acquire_timeout_seconds=1.0,
        )
    )
    main.motor = _MotorFakeSucesso(atraso_segundos=0.5)
    png = _criar_png_valido()

    async def executar():
        transport = httpx.ASGITransport(app=main.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.post(
                "/api/v1/vetores/extrair",
                files={"imagem": ("rosto.png", png, "image/png")},
            )

    resposta = asyncio.run(executar())
    assert resposta.status_code == 504


def test_endpoint_retorna_503_quando_semaforo_de_concorrencia_saturar():
    evento_liberacao = threading.Event()
    evento_iniciado = threading.Event()

    class _MotorBloqueante:
        def processar_imagem(self, bytes_imagem: bytes) -> ExtracaoVetorResponse:
            evento_iniciado.set()
            evento_liberacao.wait(timeout=2.0)
            return ExtracaoVetorResponse(
                sucesso=True,
                quantidade_rostos=1,
                vetor=[0.01] * 512,
                confianca_deteccao=0.98,
                mensagem="ok",
            )

    main.reconfigurar_limites(
        LimitesImagem(
            max_concurrent_inferences=1,
            queue_acquire_timeout_seconds=0.1,
            inference_timeout_seconds=3.0,
        )
    )
    main.motor = _MotorBloqueante()
    png = _criar_png_valido()

    async def executar():
        transport = httpx.ASGITransport(app=main.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            primeira = asyncio.create_task(
                client.post(
                    "/api/v1/vetores/extrair",
                    files={"imagem": ("rosto1.png", png, "image/png")},
                )
            )
            await asyncio.to_thread(evento_iniciado.wait, 1.0)
            segunda = await client.post(
                "/api/v1/vetores/extrair",
                files={"imagem": ("rosto2.png", png, "image/png")},
            )
            evento_liberacao.set()
            primeira_resp = await primeira
            return primeira_resp, segunda

    primeira_resp, segunda_resp = asyncio.run(executar())
    assert primeira_resp.status_code == 200
    assert segunda_resp.status_code == 503


def test_endpoint_aceita_png_valido_e_retorna_200():
    main.motor = _MotorFakeSucesso()
    png = _criar_png_valido(640, 480)

    async def executar():
        transport = httpx.ASGITransport(app=main.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.post(
                "/api/v1/vetores/extrair",
                files={"imagem": ("rosto.png", png, "image/png")},
            )

    resposta = asyncio.run(executar())
    assert resposta.status_code == 200
    assert resposta.json()["sucesso"] is True
