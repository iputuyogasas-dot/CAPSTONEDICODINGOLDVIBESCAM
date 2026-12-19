import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import fs from 'node:fs';
import path from 'node:path';
import { env } from './config/env.js';
import { apiRouter } from './routes/index.js';
import { notFoundHandler, errorHandler } from './middlewares/error.js';

/**
 * T-120 — Hardening:
 *   - helmet (CSP mengizinkan WebSocket same-origin & foto dari URL https)
 *   - CORS hanya origin frontend (CORS_ORIGIN)
 *   - trust proxy di production agar rate limit membaca IP asli di balik proxy hosting
 *   - stack trace disembunyikan di production (lihat middlewares/error.js)
 *
 * Mode satu layanan: bila SERVE_FRONTEND=true, backend juga menyajikan build frontend
 * (frontend/dist) + SPA fallback, sehingga cukup deploy 1 service + MySQL.
 */
export function createApp() {
  const app = express();

  if (env.isProd) app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'img-src': ["'self'", 'data:', 'blob:', 'https:'],
          'connect-src': ["'self'", 'ws:', 'wss:', ...env.corsOrigin],
          // Google Maps (lokasi) + dasbor Streamlit tim DS (halaman Analitik)
          'frame-src': ["'self'", 'https://www.google.com', 'https://maps.google.com', 'https://*.streamlit.app', 'https://share.streamlit.io'],
          'upgrade-insecure-requests': env.isProd ? [] : null,
        },
      },
    }),
  );
  app.use(compression());
  app.use(cors({ origin: env.corsOrigin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));

  app.use('/uploads', express.static(path.resolve(env.uploadDir), { maxAge: '7d' }));
  app.use('/api', apiRouter);

  const dist = path.resolve(env.frontendDist);
  if (env.serveFrontend && fs.existsSync(path.join(dist, 'index.html'))) {
    // File di /assets punya hash di namanya -> aman di-cache lama
    app.use('/assets', express.static(path.join(dist, 'assets'), { maxAge: '1y', immutable: true }));
    app.use(express.static(dist, { maxAge: '1h', index: false }));
    // SPA fallback: semua route non-API dikembalikan ke index.html
    app.get(/^\/(?!api\/|uploads\/|socket\.io\/).*/, (req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(dist, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
