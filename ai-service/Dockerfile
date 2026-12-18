# Untuk Hugging Face Spaces (SDK: Docker) atau Render.
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY ml ./ml
COPY app ./app
COPY models ./models
COPY data/catalog_kamera.csv ./data/catalog_kamera.csv
COPY data/processed ./data/processed
# Pengetahuan toko + indeks FAISS untuk asisten chat (RAG); tanpa ini /api/v1/chat = 503
COPY data/rag ./data/rag
ENV PORT=7860
EXPOSE 7860
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
