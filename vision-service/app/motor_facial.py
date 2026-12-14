import gc
import os
import cv2
import numpy as np
import onnxruntime as ort
from insightface.app import FaceAnalysis
from app.schemas import ExtracaoVetorResponse
from app.validacao_imagem import (
    ErroValidacaoImagem,
    LimitesImagem,
    detectar_formato_por_assinatura,
    extrair_dimensoes_cabecalho,
    validar_dimensoes,
)


def redimensionar_se_necessario(imagem: np.ndarray, max_lado: int) -> np.ndarray:
    altura, largura = imagem.shape[:2]
    maior_lado = max(largura, altura)
    if maior_lado <= max_lado:
        return imagem

    escala = max_lado / float(maior_lado)
    nova_largura = max(1, int(round(largura * escala)))
    nova_altura = max(1, int(round(altura * escala)))
    return cv2.resize(imagem, (nova_largura, nova_altura), interpolation=cv2.INTER_AREA)


class MotorFacial:
    def __init__(self, limites: LimitesImagem | None = None) -> None:
        self._limites = limites or LimitesImagem.carregar_do_ambiente()
        # Desativa arena allocator do ONNX Runtime para caber com folga em containers de 512 MB RAM (Render Free)
        sess_options = ort.SessionOptions()
        sess_options.enable_cpu_mem_arena = False
        sess_options.enable_mem_pattern = False
        sess_options.intra_op_num_threads = 1
        sess_options.inter_op_num_threads = 1

        # Carrega apenas detecção + reconhecimento (512D), reduzindo ~50% da RAM
        self._app = FaceAnalysis(
            name="buffalo_s",
            allowed_modules=["detection", "recognition"],
            providers=["CPUExecutionProvider"],
            sess_options=sess_options,
        )
        # VISION_DET_SIZE permite usar 320 em ambientes com 512 MB RAM e 640 localmente
        det_size = max(160, min(640, int(os.getenv("VISION_DET_SIZE", "320"))))
        self._app.prepare(ctx_id=0, det_size=(det_size, det_size))
        gc.collect()

    def processar_imagem(self, bytes_imagem: bytes) -> ExtracaoVetorResponse:
        formato = detectar_formato_por_assinatura(bytes_imagem)
        if formato is None:
            raise ErroValidacaoImagem(
                400,
                "O conteúdo enviado não corresponde a uma imagem válida (JPEG, PNG ou WebP).",
            )

        dimensoes_cabecalho = extrair_dimensoes_cabecalho(bytes_imagem, formato)
        if dimensoes_cabecalho is not None:
            validar_dimensoes(dimensoes_cabecalho[0], dimensoes_cabecalho[1], self._limites)

        array_np = np.frombuffer(bytes_imagem, np.uint8)
        imagem = cv2.imdecode(array_np, cv2.IMREAD_COLOR)

        if imagem is None:
            return ExtracaoVetorResponse(
                sucesso=False,
                quantidade_rostos=0,
                mensagem="Arquivo de imagem inválido ou corrompido."
            )

        altura, largura = imagem.shape[:2]
        validar_dimensoes(largura, altura, self._limites)

        imagem = redimensionar_se_necessario(imagem, self._limites.max_inference_dim)

        rostos = self._app.get(imagem)
        quantidade = len(rostos)

        if quantidade == 0:
            return ExtracaoVetorResponse(
                sucesso=False,
                quantidade_rostos=0,
                mensagem="Nenhum rosto detectado. Posicione-se em um local iluminado."
            )

        if quantidade > 1:
            return ExtracaoVetorResponse(
                sucesso=False,
                quantidade_rostos=quantidade,
                mensagem="Mais de um rosto detectado. Apenas uma pessoa deve estar na câmera."
            )

        rosto = rostos[0]
        # Normaliza o vetor (L2) para que o produto escalar equivalha à similaridade de cosseno
        vetor_normalizado = rosto.normed_embedding.astype(float).tolist()

        return ExtracaoVetorResponse(
            sucesso=True,
            quantidade_rostos=1,
            vetor=vetor_normalizado,
            confianca_deteccao=round(float(rosto.det_score), 4),
            mensagem="Vetor facial extraído com sucesso."
        )
