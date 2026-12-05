import asyncio
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import RedirectResponse
from app.motor_facial import MotorFacial
from app.schemas import ExtracaoVetorResponse
from app.validacao_imagem import (
    CONTENT_TYPES_PERMITIDOS,
    ErroValidacaoImagem,
    LimitesImagem,
    normalizar_content_type,
    validar_imagem_bytes,
)

APP_ENV = os.getenv("APP_ENV", "development").strip().lower()
IS_PRODUCTION = APP_ENV == "production"
CHUNK_LEITURA_BYTES = 64 * 1024  # 64 KB

limites: LimitesImagem = LimitesImagem.carregar_do_ambiente()
motor: MotorFacial | None = None
_semaforo_loop: tuple[asyncio.AbstractEventLoop, asyncio.Semaphore] | None = None


def reconfigurar_limites(novos_limites: LimitesImagem) -> None:
    global limites, _semaforo_loop
    limites = novos_limites
    _semaforo_loop = None


def _obter_semaforo() -> asyncio.Semaphore:
    global _semaforo_loop
    loop_atual = asyncio.get_running_loop()
    if _semaforo_loop is None or _semaforo_loop[0] is not loop_atual:
        _semaforo_loop = (loop_atual, asyncio.Semaphore(limites.max_concurrent_inferences))
    return _semaforo_loop[1]


async def _ler_upload_com_limite(imagem: UploadFile, max_bytes: int) -> bytes:
    buffer = bytearray()
    while True:
        chunk = await imagem.read(CHUNK_LEITURA_BYTES)
        if not chunk:
            break
        buffer.extend(chunk)
        if len(buffer) > max_bytes:
            limite_mb = round(max_bytes / (1024 * 1024), 1)
            raise HTTPException(
                status_code=413,
                detail=f"A imagem excede o tamanho máximo permitido de {limite_mb:g} MB.",
            )
    return bytes(buffer)


@asynccontextmanager
async def lifespan(app: FastAPI):
    global motor
    # Carrega o modelo na memória apenas uma vez durante a inicialização do container
    motor = MotorFacial(limites=limites)
    yield
    motor = None


app = FastAPI(
    title="OlharPresente - Microserviço de Visão Computacional",
    version="1.0.0",
    lifespan=lifespan,
    docs_url=None if IS_PRODUCTION else "/docs",
    redoc_url=None if IS_PRODUCTION else "/redoc",
    openapi_url=None if IS_PRODUCTION else "/openapi.json",
)


if not IS_PRODUCTION:
    @app.get("/", include_in_schema=False)
    def root():
        return RedirectResponse(url="/docs")


@app.get("/health")
def health_check():
    return {"status": "saudavel", "servico": "vision-service"}


@app.post("/api/v1/vetores/extrair", response_model=ExtracaoVetorResponse)
async def extrair_vetor(imagem: UploadFile = File(...)):
    mime = normalizar_content_type(imagem.content_type)
    if mime not in CONTENT_TYPES_PERMITIDOS:
        raise HTTPException(
            status_code=400,
            detail="Formato de imagem não suportado. Envie JPEG, PNG ou WebP.",
        )

    conteudo = await _ler_upload_com_limite(imagem, limites.max_image_bytes)

    try:
        validar_imagem_bytes(conteudo, imagem.content_type, limites)
    except ErroValidacaoImagem as erro:
        raise HTTPException(status_code=erro.status_code, detail=erro.mensagem) from erro

    if motor is None:
        raise HTTPException(
            status_code=503,
            detail="Motor de reconhecimento facial ainda não está disponível.",
        )

    semaforo = _obter_semaforo()
    try:
        await asyncio.wait_for(semaforo.acquire(), timeout=limites.queue_acquire_timeout_seconds)
    except TimeoutError as erro:
        raise HTTPException(
            status_code=503,
            detail="Serviço de visão computacional sobrecarregado. Tente novamente em instantes.",
        ) from erro

    try:
        return await asyncio.wait_for(
            asyncio.to_thread(motor.processar_imagem, conteudo),
            timeout=limites.inference_timeout_seconds,
        )
    except ErroValidacaoImagem as erro:
        raise HTTPException(status_code=erro.status_code, detail=erro.mensagem) from erro
    except TimeoutError as erro:
        raise HTTPException(
            status_code=504,
            detail="Tempo limite excedido ao processar a imagem facial.",
        ) from erro
    finally:
        semaforo.release()
