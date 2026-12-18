# Satu image: build frontend (Vite) + backend (Express + Socket.IO) yang juga menyajikan frontend.
# Deploy: Railway (service dari Dockerfile ini + plugin MySQL). Lihat DOCS/deploy.md.

# ── Tahap 1: build frontend ──────────────────────────────────────────────────
FROM node:22-alpine AS web
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
# API & socket di origin yang sama dengan halaman
ENV VITE_API_URL=/api
RUN npm run build

# ── Tahap 2: runtime backend ─────────────────────────────────────────────────
FROM node:22-alpine
RUN apk add --no-cache tzdata
ENV NODE_ENV=production \
    TZ=Asia/Jakarta \
    SERVE_FRONTEND=true \
    FRONTEND_DIST=/app/frontend/dist \
    UPLOAD_DIR=/app/backend/uploads \
    PORT=4000
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/ ./
# Riwayat booking sintetis tim DS untuk demo dashboard analitik (npm run demo:import-ds)
COPY data-science/data/synthetic /app/data-science/data/synthetic
COPY --from=web /app/frontend/dist /app/frontend/dist
COPY frontend/public/images /app/frontend/dist/images
RUN mkdir -p /app/backend/uploads/cameras && chown -R node:node /app/backend/uploads
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:${PORT}/api/health || exit 1
# Migrasi + seed dasar (idempoten) lalu jalankan server
CMD ["npm", "run", "start:prod"]
