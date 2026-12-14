FROM python:3.11-slim

WORKDIR /app

# Dependências mínimas de sistema para o OpenCV Headless
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Baixa apenas os 2 modelos ONNX necessários do buffalo_s (det_500m + w600k_mbf ~16 MB)
RUN python -c "import os, urllib.request, zipfile; \
    os.makedirs('/app/models/buffalo_s', exist_ok=True); \
    url = 'https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_s.zip'; \
    urllib.request.urlretrieve(url, '/tmp/buffalo_s.zip'); \
    zf = zipfile.ZipFile('/tmp/buffalo_s.zip'); \
    [open(f'/app/models/buffalo_s/{os.path.basename(n)}', 'wb').write(zf.read(n)) for n in zf.namelist() if os.path.basename(n) in ('det_500m.onnx', 'w600k_mbf.onnx')]; \
    zf.close(); os.remove('/tmp/buffalo_s.zip')"

COPY ./app ./app

ENV PORT=8000 \
    VISION_MODELS_DIR=/app/models/buffalo_s \
    OMP_NUM_THREADS=1 \
    OPENBLAS_NUM_THREADS=1 \
    MALLOC_ARENA_MAX=2
EXPOSE 8000 7860

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
