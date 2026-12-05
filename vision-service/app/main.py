import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.responses import RedirectResponse
from app.motor_facial import MotorFacial
from app.schemas import ExtracaoVetorResponse

APP_ENV = os.getenv("APP_ENV", "development").strip().lower()
IS_PRODUCTION = APP_ENV == "production"

motor: MotorFacial | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global motor
    # Carrega o modelo na memória apenas uma vez durante a inicialização do container
    motor = MotorFacial()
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
    if not imagem.content_type or not imagem.content_type.startswith("image/"):
        raise HTTPException(
            status_code=400,
            detail="O arquivo enviado deve ser uma imagem (JPEG ou PNG)."
        )

    conteudo = await imagem.read()
    if len(conteudo) == 0:
        raise HTTPException(status_code=400, detail="O arquivo enviado está vazio.")

    assert motor is not None
    return motor.processar_imagem(conteudo)