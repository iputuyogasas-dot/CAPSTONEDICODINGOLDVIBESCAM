/**
 * T-141 — Asisten AI (layanan tim AE) lewat backend. Kontrak: DOCS/api.md bagian Asisten AI.
 *   GET  /api/assistant/status      -> apakah fitur AI aktif (frontend menyembunyikan widget bila tidak)
 *   POST /api/assistant/parse-need  -> kalimat bebas -> isian form rekomendasi
 *   POST /api/assistant/chat        -> satu giliran percakapan asisten
 */
import { Router } from 'express';
import { z, wibDateTime } from '../utils/schemas.js';
import { validate } from '../middlewares/validate.js';
import { assistantLimiter } from '../middlewares/rateLimit.js';
import * as ai from '../services/ai.service.js';

export const assistantRouter = Router();

assistantRouter.get('/status', async (req, res) => {
  const s = await ai.getAiStatus();
  res.json({ enabled: s.enabled, ok: s.ok, model_version: s.model_version ?? null });
});

const parseBody = z.object({ text: z.string().trim().min(3, 'Tulis minimal 3 huruf').max(500) });

assistantRouter.post('/parse-need', assistantLimiter, validate({ body: parseBody }), async (req, res) => {
  res.json(await ai.parseNeed(req.valid.body.text));
});

// Konteks & riwayat diteruskan apa adanya ke layanan AI (yang memvalidasi isinya)
const chatBody = z.object({
  pesan: z.string().trim().min(1, 'Pesan kosong').max(500),
  riwayat: z
    .array(z.object({ peran: z.enum(['customer', 'asisten']), teks: z.string().max(1000) }))
    .max(10)
    .default([]),
  konteks: z
    .object({
      kebutuhan: z.record(z.string(), z.union([z.string(), z.number(), z.null()])).optional(),
      menunggu: z.string().max(20).nullable().optional(),
    })
    .nullable()
    .default(null),
  start_at: wibDateTime.optional().nullable(),
});

assistantRouter.post('/chat', assistantLimiter, validate({ body: chatBody }), async (req, res) => {
  res.json(await ai.chat(req.valid.body));
});
