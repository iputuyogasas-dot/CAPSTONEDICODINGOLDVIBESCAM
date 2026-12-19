import dotenv from 'dotenv';

dotenv.config({ quiet: true });

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Environment variable ${name} wajib diisi`);
  }
  return value;
}

const nodeEnv = process.env.NODE_ENV ?? 'development';

export const env = {
  nodeEnv,
  isProd: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  // Angka (lokal/Docker) atau path socket (beberapa loader cPanel mengisi PORT dengan path)
  port: /^\d+$/.test(process.env.PORT ?? '4000') ? Number(process.env.PORT ?? 4000) : process.env.PORT,
  corsOrigin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  db: {
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 3306),
    name: required('DB_NAME', nodeEnv === 'test' ? 'oldvibescam_test' : 'oldvibescam_app'),
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    logging: process.env.DB_LOGGING === 'true',
  },
  jwt: {
    secret: required('JWT_SECRET', nodeEnv === 'production' ? undefined : 'dev-secret-ganti-di-production'),
    expiresIn: process.env.JWT_EXPIRES_IN ?? '12h',
  },
  seed: {
    ownerEmail: process.env.SEED_OWNER_EMAIL ?? 'owner@oldvibescam.test',
    ownerPassword: process.env.SEED_OWNER_PASSWORD ?? 'owner12345',
    ownerName: process.env.SEED_OWNER_NAME ?? 'Owner Oldvibescam',
    staffEmail: process.env.SEED_STAFF_EMAIL ?? 'karyawan@oldvibescam.test',
    staffPassword: process.env.SEED_STAFF_PASSWORD ?? 'karyawan12345',
    staffName: process.env.SEED_STAFF_NAME ?? 'Karyawan Oldvibescam',
  },
  timezone: 'Asia/Jakarta',
  cronEnabled: process.env.CRON_ENABLED !== 'false' && nodeEnv !== 'test',
  recommender: {
    // v1 = skor aturan di backend · v2 = recommender/ (KNN contoh) · ai = layanan AI tim AE (ai-service/)
    engine: process.env.RECOMMENDER ?? 'v1',
    v2Url: process.env.RECOMMENDER_V2_URL ?? 'http://127.0.0.1:8000',
    v2TimeoutMs: Number(process.env.RECOMMENDER_V2_TIMEOUT_MS ?? 3000),
  },
  // T-141 — layanan AI tim AE (ai-service/, kontrak DOCS/integrasi-ai-ds.md). Kosong = fitur AI mati.
  ai: {
    url: (process.env.AI_SERVICE_URL ?? '').replace(/\/+$/, ''),
    apiKey: process.env.AI_SERVICE_API_KEY ?? '',
    timeoutMs: Number(process.env.AI_SERVICE_TIMEOUT_MS ?? 20000),
  },
  uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
  // Mode satu layanan: backend juga menyajikan build frontend
  serveFrontend: process.env.SERVE_FRONTEND === 'true',
  frontendDist: process.env.FRONTEND_DIST ?? '../frontend/dist',
  rateLimit: {
    disabled: process.env.RATE_LIMIT_DISABLED === 'true' || nodeEnv === 'test',
  },
};
