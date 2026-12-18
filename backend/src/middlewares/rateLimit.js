/**
 * T-047 — Rate limiter endpoint publik (per IP). Nonaktif saat test.
 */
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

function make({ windowMs, limit, message }) {
  if (env.rateLimit.disabled) return (req, res, next) => next();
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) =>
      res.status(429).json({ error: { code: 'TOO_MANY_REQUESTS', message, details: null } }),
  });
}

export const bookingLimiter = make({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Terlalu banyak percobaan pemesanan. Coba lagi dalam 15 menit.',
});

export const trackLimiter = make({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: 'Terlalu banyak percobaan cek status. Coba lagi dalam 15 menit.',
});

export const loginLimiter = make({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: 'Terlalu banyak percobaan login. Coba lagi dalam 15 menit.',
});

// T-141 — asisten AI (memanggil Gemini di layanan AE: batasi supaya kuota tidak habis)
export const assistantLimiter = make({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  message: 'Terlalu banyak pesan ke asisten. Coba lagi dalam beberapa menit.',
});
