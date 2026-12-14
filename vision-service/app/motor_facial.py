import gc
import os
import cv2
import numpy as np
import onnxruntime as ort
from app.schemas import ExtracaoVetorResponse
from app.validacao_imagem import (
    ErroValidacaoImagem,
    LimitesImagem,
    detectar_formato_por_assinatura,
    extrair_dimensoes_cabecalho,
    validar_dimensoes,
)

# Pontos de referência padrão do ArcFace (112x112) para alinhamento facial
_ARCFACE_DST = np.array(
    [
        [38.2946, 51.6963],
        [73.5318, 51.5014],
        [56.0252, 71.7366],
        [41.5493, 92.3655],
        [70.7299, 92.2041],
    ],
    dtype=np.float32,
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


def _nms(boxes: np.ndarray, scores: np.ndarray, iou_thresh: float = 0.4) -> list[int]:
    x1, y1, x2, y2 = boxes[:, 0], boxes[:, 1], boxes[:, 2], boxes[:, 3]
    areas = np.maximum(0.0, x2 - x1 + 1.0) * np.maximum(0.0, y2 - y1 + 1.0)
    ordem = scores.argsort()[::-1]
    mantidos: list[int] = []

    while ordem.size > 0:
        i = int(ordem[0])
        mantidos.append(i)
        if ordem.size == 1:
            break
        xx1 = np.maximum(x1[i], x1[ordem[1:]])
        yy1 = np.maximum(y1[i], y1[ordem[1:]])
        xx2 = np.minimum(x2[i], x2[ordem[1:]])
        yy2 = np.minimum(y2[i], y2[ordem[1:]])
        inter = np.maximum(0.0, xx2 - xx1 + 1.0) * np.maximum(0.0, yy2 - yy1 + 1.0)
        iou = inter / (areas[i] + areas[ordem[1:]] - inter + 1e-6)
        ordem = ordem[np.where(iou <= iou_thresh)[0] + 1]

    return mantidos


class MotorFacial:
    """
    Executa detecção (SCRFD det_500m.onnx) e reconhecimento (MobileFaceNet w600k_mbf.onnx)
    do pacote buffalo_s diretamente via ONNX Runtime + OpenCV, mantendo vetores 512D
    com baixo consumo de memória (~200 MB RAM).
    """

    def __init__(self, limites: LimitesImagem | None = None) -> None:
        self._limites = limites or LimitesImagem.carregar_do_ambiente()
        self._det_size = max(160, min(640, int(os.getenv("VISION_DET_SIZE", "320"))))
        self._det_thresh = float(os.getenv("VISION_DET_THRESH", "0.5"))

        models_dir = os.getenv("VISION_MODELS_DIR", "/app/models/buffalo_s")
        det_path = os.path.join(models_dir, "det_500m.onnx")
        rec_path = os.path.join(models_dir, "w600k_mbf.onnx")

        sess_options = ort.SessionOptions()
        sess_options.enable_cpu_mem_arena = False
        sess_options.enable_mem_pattern = False
        sess_options.intra_op_num_threads = 1
        sess_options.inter_op_num_threads = 1

        self._det_session = ort.InferenceSession(
            det_path, sess_options=sess_options, providers=["CPUExecutionProvider"]
        )
        self._det_input_name = self._det_session.get_inputs()[0].name

        self._rec_session = ort.InferenceSession(
            rec_path, sess_options=sess_options, providers=["CPUExecutionProvider"]
        )
        self._rec_input_name = self._rec_session.get_inputs()[0].name
        gc.collect()

    def _detectar_rostos(self, imagem: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        h_orig, w_orig = imagem.shape[:2]
        tamanho = self._det_size
        escala = min(tamanho / float(h_orig), tamanho / float(w_orig))
        novo_w = max(1, int(round(w_orig * escala)))
        novo_h = max(1, int(round(h_orig * escala)))

        redim = cv2.resize(imagem, (novo_w, novo_h))
        canvas = np.zeros((tamanho, tamanho, 3), dtype=np.uint8)
        canvas[:novo_h, :novo_w, :] = redim

        blob = cv2.dnn.blobFromImage(
            canvas, 1.0 / 128.0, (tamanho, tamanho), (127.5, 127.5, 127.5), swapRB=True
        )
        saidas = self._det_session.run(None, {self._det_input_name: blob})

        strides = [8, 16, 32]
        fmc = 3
        scores_lista, bboxes_lista, kps_lista = [], [], []

        for idx, stride in enumerate(strides):
            scores = saidas[idx].reshape(-1)
            bbox_preds = saidas[idx + fmc].reshape(-1, 4) * stride
            kps_preds = saidas[idx + fmc * 2].reshape(-1, 10) * stride

            grid_h = tamanho // stride
            grid_w = tamanho // stride
            anchor_centers = np.stack(np.mgrid[:grid_h, :grid_w][::-1], axis=-1).astype(np.float32)
            anchor_centers = (anchor_centers * stride).reshape(-1, 2)
            # SCRFD det_500m usa 2 anchors por célula
            anchor_centers = np.stack([anchor_centers, anchor_centers], axis=1).reshape(-1, 2)

            pos_inds = np.where(scores >= self._det_thresh)[0]
            if pos_inds.size == 0:
                continue

            ac = anchor_centers[pos_inds]
            bp = bbox_preds[pos_inds]
            kp = kps_preds[pos_inds]

            x1 = ac[:, 0] - bp[:, 0]
            y1 = ac[:, 1] - bp[:, 1]
            x2 = ac[:, 0] + bp[:, 2]
            y2 = ac[:, 1] + bp[:, 3]
            bboxes = np.stack([x1, y1, x2, y2], axis=-1)

            kps = np.empty((pos_inds.size, 5, 2), dtype=np.float32)
            for p in range(5):
                kps[:, p, 0] = ac[:, 0] + kp[:, p * 2]
                kps[:, p, 1] = ac[:, 1] + kp[:, p * 2 + 1]

            scores_lista.append(scores[pos_inds])
            bboxes_lista.append(bboxes)
            kps_lista.append(kps)

        if not scores_lista:
            return np.empty((0, 4)), np.empty((0,)), np.empty((0, 5, 2))

        todos_scores = np.concatenate(scores_lista, axis=0)
        todos_bboxes = np.concatenate(bboxes_lista, axis=0) / escala
        todos_kps = np.concatenate(kps_lista, axis=0) / escala

        mantidos = _nms(todos_bboxes, todos_scores, iou_thresh=0.4)
        return todos_bboxes[mantidos], todos_scores[mantidos], todos_kps[mantidos]

    def _extrair_embedding(self, imagem: np.ndarray, kps: np.ndarray) -> np.ndarray:
        matriz, _ = cv2.estimateAffinePartial2D(kps.astype(np.float32), _ARCFACE_DST, method=cv2.LMEDS)
        if matriz is None:
            alinhada = cv2.resize(imagem, (112, 112))
        else:
            alinhada = cv2.warpAffine(imagem, matriz, (112, 112), borderValue=0.0)

        blob = cv2.dnn.blobFromImage(
            alinhada, 1.0 / 127.5, (112, 112), (127.5, 127.5, 127.5), swapRB=True
        )
        embedding = self._rec_session.run(None, {self._rec_input_name: blob})[0].reshape(-1)
        norma = float(np.linalg.norm(embedding))
        if norma > 0:
            embedding = embedding / norma
        return embedding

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
                mensagem="Arquivo de imagem inválido ou corrompido.",
            )

        altura, largura = imagem.shape[:2]
        validar_dimensoes(largura, altura, self._limites)

        imagem = redimensionar_se_necessario(imagem, self._limites.max_inference_dim)

        _, scores, kps = self._detectar_rostos(imagem)
        quantidade = len(scores)

        if quantidade == 0:
            return ExtracaoVetorResponse(
                sucesso=False,
                quantidade_rostos=0,
                mensagem="Nenhum rosto detectado. Posicione-se em um local iluminado.",
            )

        if quantidade > 1:
            return ExtracaoVetorResponse(
                sucesso=False,
                quantidade_rostos=quantidade,
                mensagem="Mais de um rosto detectado. Apenas uma pessoa deve estar na câmera.",
            )

        vetor_normalizado = self._extrair_embedding(imagem, kps[0]).astype(float).tolist()

        return ExtracaoVetorResponse(
            sucesso=True,
            quantidade_rostos=1,
            vetor=vetor_normalizado,
            confianca_deteccao=round(float(scores[0]), 4),
            mensagem="Vetor facial extraído com sucesso.",
        )
