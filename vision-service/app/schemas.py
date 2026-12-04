from pydantic import BaseModel
from typing import List, Optional


class ExtracaoVetorResponse(BaseModel):
    sucesso: bool
    quantidade_rostos: int
    vetor: Optional[List[float]] = None
    confianca_deteccao: Optional[float] = None
    mensagem: Optional[str] = None