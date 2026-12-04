import cv2
import numpy as np
from insightface.app import FaceAnalysis
from app.schemas import ExtracaoVetorResponse


class MotorFacial:
    def __init__(self) -> None:
        # buffalo_s utiliza vetores de 512 dimensões com baixo consumo de memória
        self._app = FaceAnalysis(
            name="buffalo_s",
            providers=["CPUExecutionProvider"]
        )
        # det_size=(640, 640) equilibra velocidade e precisão na detecção
        self._app.prepare(ctx_id=0, det_size=(640, 640))

    def processar_imagem(self, bytes_imagem: bytes) -> ExtracaoVetorResponse:
        array_np = np.frombuffer(bytes_imagem, np.uint8)
        imagem = cv2.imdecode(array_np, cv2.IMREAD_COLOR)

        if imagem is None:
            return ExtracaoVetorResponse(
                sucesso=False,
                quantidade_rostos=0,
                mensagem="Arquivo de imagem inválido ou corrompido."
            )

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