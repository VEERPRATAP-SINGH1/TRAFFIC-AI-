# ── ML Worker Dockerfile ───────────────────────────────────────────────────
# Supports CPU inference by default.
# For GPU: use FROM pytorch/pytorch:2.3.0-cuda12.1-cudnn8-runtime
FROM python:3.11-slim-bookworm

LABEL description="TrafficAI — YOLOv8 Vehicle Detection Worker"

# OpenCV runtime deps
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 libsm6 libxrender1 libxext6 libgl1 \
    ffmpeg curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Pre-download YOLOv8m weights at build time
RUN python -c "from ultralytics import YOLO; YOLO('yolov8m.pt')" && \
    mkdir -p /models && mv /root/.config/Ultralytics/yolov8m.pt /models/ 2>/dev/null || true

COPY . .

RUN useradd -m -u 1000 mluser && chown -R mluser:mluser /app /models
USER mluser

CMD ["python", "processors/stream_processor.py", "/app/camera_config.json"]
