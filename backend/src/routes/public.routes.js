/**
 * Endpoint publik customer (PRD 11).
 */
import { Router } from 'express';
import { z, idParam, qtySchema, wibDateTime, dateStr, boolQuery, optionalString } from '../utils/schemas.js';
import { validate } from '../middlewares/validate.js';
import { bookingLimiter, trackLimiter } from '../middlewares/rateLimit.js';
import { listCatalog, getCameraDetail } from '../services/camera.service.js';
import { getSlots } from '../services/availability.service.js';
import { createWebBooking, publicBooking } from '../services/booking.service.js';
import * as bookingRepo from '../repositories/booking.repo.js';
import { phoneLast4 } from '../utils/phone.js';
import { recommend } from '../services/recommendation.service.js';
import * as samplePhotos from '../services/samplePhoto.service.js';
import { getPublicSettings } from '../services/settings.service.js';
import * as catalogRepo from '../repositories/catalog.repo.js';
import { validatePackages } from '../domain/rules.js';
import { getSettings } from '../services/settings.service.js';
import { AppError } from '../middlewares/error.js';

export const publicRouter = Router();

// Info umum untuk frontend: jam operasional, info rekening, daftar tag kebutuhan
publicRouter.get('/meta', async (req, res) => {
  const [settings, purposeTags] = await Promise.all([getPublicSettings(), catalogRepo.listPurposeTags()]);
  res.json({ settings, purpose_tags: purposeTags });
});

// T-048 / T-049 — katalog + filter
const catalogQuery = z.object({
  type: z.enum(['mirrorless', 'digicam', 'instant']).optional(),
  q: z.string().trim().max(100).optional(),
  min_price: z.coerce.number().int().min(0).optional(),
  max_price: z.coerce.number().int().min(0).optional(),
  qty_24h: qtySchema.optional(),
  qty_6h: qtySchema.optional(),
  start_at: wibDateTime.optional(),
  include_unavailable: boolQuery,
});

publicRouter.get('/cameras', validate({ query: catalogQuery }), async (req, res) => {
  res.json(await listCatalog(req.valid.query));
});

// T-050 — detail
publicRouter.get('/cameras/:id', validate({ params: idParam }), async (req, res) => {
  res.json(await getCameraDetail(req.valid.params.id));
});

// T-137 — galeri hasil foto dari customer
const samplesQuery = z.object({
  camera_model_id: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(60).default(24),
  offset: z.coerce.number().int().min(0).default(0),
});

publicRouter.get('/sample-photos', validate({ query: samplesQuery }), async (req, res) => {
  const { camera_model_id: cameraModelId, limit, offset } = req.valid.query;
  const [list, cameras] = await Promise.all([
    samplePhotos.listPublic({ cameraModelId, limit, offset }),
    samplePhotos.countsByModel(),
  ]);
  res.json({ ...list, limit, offset, cameras });
});

// T-046 — slot jam ambil
const slotsQuery = z.object({
  date: dateStr,
  qty_24h: qtySchema.default(0),
  qty_6h: qtySchema.default(0),
});

publicRouter.get('/cameras/:id/slots', validate({ params: idParam, query: slotsQuery }), async (req, res) => {
  const { id } = req.valid.params;
  const { date, qty_24h: qty24h, qty_6h: qty6h } = req.valid.query;
  const model = await catalogRepo.getModel(id);
  if (!model) throw AppError.notFound('Kamera tidak ditemukan', 'CAMERA_NOT_FOUND');
  const pkgs = (await catalogRepo.packagesByModel([id]))[id];
  const pk = validatePackages(qty24h, qty6h, pkgs, await getSettings());
  if (!pk.ok) throw AppError.unprocessable(pk.message, null, pk.code);
  res.json(await getSlots(id, date, qty24h, qty6h));
});

// T-045 — ajukan pemesanan
const bookingBody = z.object({
  camera_model_id: z.coerce.number().int().positive(),
  qty_24h: qtySchema.default(0),
  qty_6h: qtySchema.default(0),
  start_at: wibDateTime,
  customer_name: z.string().trim().min(2, 'Nama minimal 2 huruf').max(100),
  customer_phone: z.string().trim().min(8, 'Nomor WhatsApp wajib diisi').max(20),
  notes: optionalString(500),
});

publicRouter.post('/bookings', bookingLimiter, validate({ body: bookingBody }), async (req, res) => {
  const booking = await createWebBooking(req.valid.body);
  res.status(201).json({ booking });
});

// T-109 — rekomendasi kamera (kontrak PRD M4)
const recommendationBody = z.object({
  purpose: z.string().trim().min(1).max(60),
  budget: z.coerce.number().int().min(1000, 'Anggaran minimal Rp1.000').max(10_000_000),
  duration: z.object({ qty_24h: qtySchema.default(0), qty_6h: qtySchema.default(0) }),
  start_at: wibDateTime.optional().nullable(),
  preferences: z
    .object({
      type: z.enum(['any', 'mirrorless', 'digicam', 'instant']).default('any'),
      needs_video: z.boolean().default(false),
      beginner_friendly: z.boolean().default(false),
    })
    .default({ type: 'any', needs_video: false, beginner_friendly: false }),
});

publicRouter.post('/recommendations', validate({ body: recommendationBody }), async (req, res) => {
  res.json(await recommend(req.valid.body, { debug: req.query.debug === '1' }));
});

// T-064 — cek status pesanan (kode booking + 4 digit akhir WA)
const trackQuery = z.object({
  code: z.string().trim().toUpperCase().min(5).max(30),
  phone_last4: z.string().trim().regex(/^\d{4}$/, '4 digit terakhir nomor WhatsApp'),
});

publicRouter.get('/bookings/track', trackLimiter, validate({ query: trackQuery }), async (req, res) => {
  const { code, phone_last4: last4 } = req.valid.query;
  const booking = await bookingRepo.getBookingByCode(code);
  // Respons sama untuk kode tidak ada / nomor salah / blokir (analysis A-10)
  if (!booking || booking.source === 'block' || phoneLast4(booking.customer_phone) !== last4) {
    throw AppError.notFound('Pesanan tidak ditemukan. Periksa kode booking dan 4 digit nomor WhatsApp.', 'BOOKING_NOT_FOUND');
  }
  res.json({ booking: publicBooking(booking, await getSettings()) });
});
