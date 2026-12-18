/**
 * Endpoint dashboard (PRD 11). Semua butuh login; 🔒 = owner saja (PRD 5.1).
 */
import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import { z, idParam, qtySchema, wibDateTime, dateStr, optionalString, boolQuery } from '../utils/schemas.js';
import { validate } from '../middlewares/validate.js';
import { requireAuth, requireOwner } from '../middlewares/auth.js';
import { AppError } from '../middlewares/error.js';
import { select, selectOne, execute } from '../db/index.js';
import { env } from '../config/env.js';
import * as adminBooking from '../services/adminBooking.service.js';
import * as adminCatalog from '../services/adminCatalog.service.js';
import * as samplePhotos from '../services/samplePhoto.service.js';
import { getAnalytics } from '../services/analytics.service.js';
import { getSettings, saveSettings, locationOf } from '../services/settings.service.js';
import { resolveMapsCoords } from '../services/location.service.js';
import { DEPOSIT_TYPES } from '../domain/statusMachine.js';
import { formatIso, dateWib } from '../utils/time.js';
import { bus } from '../realtime/bus.js';
import { USER_DEACTIVATED } from '../realtime/socket.js';

export const adminRouter = Router();
adminRouter.use(requireAuth);

const STATUSES = [
  'MENUNGGU_PEMBAYARAN',
  'DIKONFIRMASI',
  'SEDANG_DISEWA',
  'SELESAI',
  'DITOLAK',
  'DIBATALKAN',
  'KEDALUWARSA',
  'BLOKIR',
];

// ═══ Booking (owner & karyawan) ═════════════════════════════════════════════

// T-070
adminRouter.get('/dashboard/summary', async (req, res) => {
  res.json(await adminBooking.getSummary());
});

// T-143 🔒 — analitik booking (tren, kamera terlaris, hari ramai, paket, jarak pemesanan)
const analyticsQuery = z.object({ months: z.coerce.number().int().min(1).max(24).default(12) });
adminRouter.get('/dashboard/analytics', requireOwner, validate({ query: analyticsQuery }), async (req, res) => {
  res.json(await getAnalytics(req.valid.query));
});

// T-067
const listQuery = z.object({
  status: z
    .string()
    .optional()
    .transform((s) => (s ? s.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean) : []))
    .refine((arr) => arr.every((s) => STATUSES.includes(s)), { message: 'Status tidak dikenal' }),
  source: z.enum(['web', 'manual', 'block']).optional(),
  include_blocks: boolQuery,
  camera_model_id: z.coerce.number().int().positive().optional(),
  camera_unit_id: z.coerce.number().int().positive().optional(),
  date_from: dateStr.optional(),
  date_to: dateStr.optional(),
  q: z.string().trim().max(100).optional(),
  flag: z.enum(['late', 'unpaid_past_pickup']).optional(),
  sort: z.enum(['start_desc', 'start_asc', 'created_desc']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
});

adminRouter.get('/bookings', validate({ query: listQuery }), async (req, res) => {
  res.json(await adminBooking.listBookings(req.valid.query));
});

// T-068
adminRouter.get('/bookings/:id', validate({ params: idParam }), async (req, res) => {
  res.json(await adminBooking.getBookingDetail(req.valid.params.id));
});

// T-071 booking manual / T-072 blokir unit
const manualBody = z.object({
  type: z.literal('booking').default('booking'),
  camera_model_id: z.coerce.number().int().positive(),
  camera_unit_id: z.coerce.number().int().positive().optional().nullable(),
  qty_24h: qtySchema.default(0),
  qty_6h: qtySchema.default(0),
  start_at: wibDateTime,
  customer_name: z.string().trim().min(2).max(100),
  customer_phone: z.string().trim().min(8).max(20),
  notes: optionalString(500),
  status: z.enum(['DIKONFIRMASI', 'MENUNGGU_PEMBAYARAN']).default('DIKONFIRMASI'),
});
const blockBody = z.object({
  type: z.literal('block'),
  camera_unit_id: z.coerce.number().int().positive(),
  start_at: wibDateTime,
  end_at: wibDateTime,
  notes: optionalString(255),
});

adminRouter.post('/bookings', async (req, res) => {
  const isBlock = req.body?.type === 'block';
  const parsed = (isBlock ? blockBody : manualBody).safeParse(req.body ?? {});
  if (!parsed.success) {
    throw AppError.unprocessable(
      'Data yang dikirim tidak valid',
      parsed.error.issues.map((i) => ({ field: ['body', ...i.path].join('.'), message: i.message })),
    );
  }
  const booking = isBlock
    ? await adminBooking.createBlock(parsed.data, req.user)
    : await adminBooking.createManualBooking(parsed.data, req.user);
  res.status(201).json({ booking });
});

// T-069
const statusBody = z.object({
  action: z.enum(['confirm', 'reject', 'pickup', 'complete', 'cancel']),
  deposit_type: z.enum(DEPOSIT_TYPES).optional(),
  note: optionalString(255),
});

adminRouter.patch('/bookings/:id/status', validate({ params: idParam, body: statusBody }), async (req, res) => {
  const booking = await adminBooking.changeStatus(req.valid.params.id, req.valid.body, req.user);
  res.json({ booking });
});

// T-073
const extendBody = z
  .object({
    end_at: wibDateTime.optional(),
    extra_hours: z.coerce.number().positive().max(168).optional(),
  })
  .refine((v) => v.end_at || v.extra_hours, { message: 'Isi end_at atau extra_hours' });

adminRouter.patch('/bookings/:id/extend', validate({ params: idParam, body: extendBody }), async (req, res) => {
  const booking = await adminBooking.extendBooking(req.valid.params.id, req.valid.body, req.user);
  res.json({ booking });
});

// T-074
const moveBody = z.object({ camera_unit_id: z.coerce.number().int().positive() });

adminRouter.patch('/bookings/:id/unit', validate({ params: idParam, body: moveBody }), async (req, res) => {
  const booking = await adminBooking.moveBookingUnit(req.valid.params.id, req.valid.body, req.user);
  res.json({ booking });
});

// T-075
const scheduleQuery = z
  .object({ from: dateStr, to: dateStr })
  .refine((v) => !dateWib(v.to).isBefore(dateWib(v.from)), { message: 'Tanggal akhir harus setelah tanggal awal' })
  .refine((v) => dateWib(v.to).diff(dateWib(v.from), 'day') <= 31, { message: 'Rentang maksimal 31 hari' });

adminRouter.get('/schedule', validate({ query: scheduleQuery }), async (req, res) => {
  res.json(await adminBooking.getSchedule(req.valid.query));
});

// Daftar ringan untuk form (model & unit aktif) — owner & karyawan
adminRouter.get('/options', async (req, res) => {
  const [models, units, packages] = await Promise.all([
    select('SELECT id, name, type, is_active FROM camera_models ORDER BY id'),
    select('SELECT id, camera_model_id, unit_code, color, status FROM camera_units ORDER BY camera_model_id, id'),
    select('SELECT camera_model_id, code, duration_hours, price, is_active FROM camera_packages ORDER BY duration_hours'),
  ]);
  res.json({
    models: models.map((m) => ({
      ...m,
      is_active: Boolean(m.is_active),
      packages: packages
        .filter((p) => p.camera_model_id === m.id && p.is_active)
        .map((p) => ({ code: p.code, duration_hours: p.duration_hours, price: p.price })),
    })),
    units,
  });
});

// ═══ Katalog (🔒 owner) ══════════════════════════════════════════════════════

const packageItem = z.object({
  code: z.enum(['6h', '24h']),
  price: z.coerce.number().int().min(0).max(10_000_000),
  is_active: z.boolean().optional(),
});
const cameraBase = {
  name: z.string().trim().min(2).max(100),
  brand: z.string().trim().min(1).max(50),
  type: z.enum(['mirrorless', 'digicam', 'instant']),
  // T-141: ID kamera di layanan AI (mis. cam-m10); kosong = belum dikenal model AI
  ml_camera_id: optionalString(40).refine((v) => v == null || /^[a-z0-9-]+$/.test(v), {
    message: 'Hanya huruf kecil, angka, dan tanda minus (mis. cam-m10)',
  }),
  resolution_mp: z.coerce.number().min(0).max(999.9).nullable().optional(),
  sensor: optionalString(100),
  video_capability: optionalString(100),
  description: optionalString(2000),
  is_active: z.boolean().optional(),
};
const createCameraBody = z.object({
  ...cameraBase,
  packages: z.array(packageItem).min(1, 'Minimal 1 paket'),
  units: z
    .array(z.object({ unit_code: z.string().trim().min(2).max(30), color: optionalString(30), condition_note: optionalString(255) }))
    .min(1, 'Minimal 1 unit')
    .optional(),
});
const updateCameraBody = z.object(Object.fromEntries(Object.entries(cameraBase).map(([k, v]) => [k, v.optional()])));

adminRouter.get('/cameras', requireOwner, async (req, res) => {
  res.json({ items: await adminCatalog.listCamerasAdmin() });
});
adminRouter.get('/cameras/:id', requireOwner, validate({ params: idParam }), async (req, res) => {
  res.json({ camera: await adminCatalog.getCameraAdmin(req.valid.params.id) });
});
adminRouter.post('/cameras', requireOwner, validate({ body: createCameraBody }), async (req, res) => {
  res.status(201).json({ camera: await adminCatalog.createCamera(req.valid.body) });
});
adminRouter.patch('/cameras/:id', requireOwner, validate({ params: idParam, body: updateCameraBody }), async (req, res) => {
  res.json({ camera: await adminCatalog.updateCamera(req.valid.params.id, req.valid.body) });
});

// T-077 — paket & harga
adminRouter.put(
  '/cameras/:id/packages',
  requireOwner,
  validate({ params: idParam, body: z.object({ packages: z.array(packageItem).min(1) }) }),
  async (req, res) => {
    res.json({ camera: await adminCatalog.updatePackages(req.valid.params.id, req.valid.body.packages) });
  },
);

// T-080 — skor tag kebutuhan
adminRouter.put(
  '/cameras/:id/scores',
  requireOwner,
  validate({
    params: idParam,
    body: z.object({ scores: z.record(z.string(), z.coerce.number().int().min(1).max(5)) }),
  }),
  async (req, res) => {
    res.json({ camera: await adminCatalog.updateScores(req.valid.params.id, req.valid.body.scores) });
  },
);

// T-079 / T-138 — foto produk & T-137 — hasil foto customer (upload file atau URL)
const ALLOWED_MIME = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
function makeUpload(subdir, maxFiles) {
  const dir = path.resolve(env.uploadDir, subdir);
  fs.mkdirSync(dir, { recursive: true });
  return multer({
    storage: multer.diskStorage({
      destination: dir,
      filename: (req, file, cb) =>
        cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ALLOWED_MIME[file.mimetype]}`),
    }),
    limits: { fileSize: 3 * 1024 * 1024, files: maxFiles },
    fileFilter: (req, file, cb) => {
      if (ALLOWED_MIME[file.mimetype]) cb(null, true);
      else cb(AppError.unprocessable('Format foto harus JPG, PNG, atau WEBP', null, 'INVALID_IMAGE_TYPE'));
    },
  });
}
const uploadProduct = makeUpload('cameras', 1);
const uploadSamples = makeUpload('samples', 10);

/** Hapus file yang sudah terunggah bila handler gagal (agar tidak menumpuk file yatim). */
function withUploadCleanup(handler) {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (err) {
      const files = [req.file, ...(req.files ?? [])].filter(Boolean);
      await Promise.all(files.map((f) => fs.promises.unlink(f.path).catch(() => {})));
      throw err;
    }
  };
}

function bodyUrl(req) {
  const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  if (url && !/^(https?:\/\/|\/)/.test(url)) throw AppError.unprocessable('URL foto tidak valid', null, 'INVALID_URL');
  return url;
}

adminRouter.post(
  '/cameras/:id/images',
  requireOwner,
  uploadProduct.single('file'),
  validate({ params: idParam }),
  withUploadCleanup(async (req, res) => {
    res.status(201).json({ camera: await adminCatalog.addImage(req.valid.params.id, { url: bodyUrl(req), file: req.file }) });
  }),
);
adminRouter.patch(
  '/images/:id',
  requireOwner,
  validate({
    params: idParam,
    body: z.object({
      is_primary: z.boolean().optional(),
      sort_order: z.coerce.number().int().min(0).optional(),
      move: z.enum(['up', 'down']).optional(),
    }),
  }),
  async (req, res) => {
    res.json({ camera: await adminCatalog.updateImage(req.valid.params.id, req.valid.body) });
  },
);
// T-138 — ganti foto produk (status foto utama & urutan tetap)
adminRouter.post(
  '/images/:id/replace',
  requireOwner,
  uploadProduct.single('file'),
  validate({ params: idParam }),
  withUploadCleanup(async (req, res) => {
    res.json({ camera: await adminCatalog.replaceImage(req.valid.params.id, { url: bodyUrl(req), file: req.file }) });
  }),
);
adminRouter.delete('/images/:id', requireOwner, validate({ params: idParam }), async (req, res) => {
  res.json({ camera: await adminCatalog.deleteImage(req.valid.params.id) });
});

// T-137 — hasil foto customer
const sampleText = optionalString;
adminRouter.get('/cameras/:id/sample-photos', requireOwner, validate({ params: idParam }), async (req, res) => {
  res.json({ items: await samplePhotos.listAdmin(req.valid.params.id) });
});
adminRouter.post(
  '/cameras/:id/sample-photos',
  requireOwner,
  uploadSamples.array('files', 10),
  validate({ params: idParam, body: z.object({ caption: sampleText(200), credit: sampleText(100), url: z.string().optional() }) }),
  withUploadCleanup(async (req, res) => {
    const items = await samplePhotos.addPhotos(
      req.valid.params.id,
      { files: req.files ?? [], url: bodyUrl(req), caption: req.valid.body.caption, credit: req.valid.body.credit },
      req.user,
    );
    res.status(201).json({ items });
  }),
);
adminRouter.patch(
  '/sample-photos/:id',
  requireOwner,
  validate({
    params: idParam,
    body: z.object({
      caption: sampleText(200),
      credit: sampleText(100),
      is_published: z.boolean().optional(),
      move: z.enum(['up', 'down']).optional(),
    }),
  }),
  async (req, res) => {
    res.json({ items: await samplePhotos.updatePhoto(req.valid.params.id, req.valid.body) });
  },
);
adminRouter.delete('/sample-photos/:id', requireOwner, validate({ params: idParam }), async (req, res) => {
  res.json({ items: await samplePhotos.deletePhoto(req.valid.params.id) });
});

// T-078 — unit
const unitFields = {
  unit_code: z.string().trim().toUpperCase().min(2).max(30),
  color: optionalString(30),
  condition_note: optionalString(255),
  status: z.enum(['active', 'maintenance', 'inactive']),
};
adminRouter.get('/units', requireOwner, async (req, res) => {
  res.json({ items: await adminCatalog.listUnits() });
});
adminRouter.post(
  '/units',
  requireOwner,
  validate({ body: z.object({ camera_model_id: z.coerce.number().int().positive(), ...unitFields, status: unitFields.status.optional() }) }),
  async (req, res) => {
    res.status(201).json({ unit: await adminCatalog.createUnit(req.valid.body) });
  },
);
adminRouter.patch(
  '/units/:id',
  requireOwner,
  validate({ params: idParam, body: z.object(Object.fromEntries(Object.entries(unitFields).map(([k, v]) => [k, v.optional()]))) }),
  async (req, res) => {
    res.json(await adminCatalog.updateUnit(req.valid.params.id, req.valid.body));
  },
);
adminRouter.delete('/units/:id', requireOwner, validate({ params: idParam }), async (req, res) => {
  await adminCatalog.deleteUnit(req.valid.params.id);
  res.status(204).end();
});

// ═══ Pengaturan (🔒 owner) — T-081 ═══════════════════════════════════════════
const hm = z.string().regex(/^([01]\d|2[0-4]):[0-5]\d$/, 'Format jam HH:MM');
const settingsBody = z
  .object({
    buffer_minutes: z.coerce.number().int().min(0).max(24 * 60).optional(),
    open_time: hm.optional(),
    close_time: hm.optional(),
    slot_interval_minutes: z.coerce.number().int().refine((v) => [15, 30, 60].includes(v), 'Pilih 15, 30, atau 60').optional(),
    max_unpaid_per_phone: z.coerce.number().int().min(1).max(20).optional(),
    max_duration_hours: z.coerce.number().int().min(6).max(24 * 30).optional(),
    bank_info: z.string().trim().min(1).max(500).optional(),
    // Lokasi: boleh dikosongkan (bagian lokasi di website ikut disembunyikan)
    location_name: z.string().trim().max(100).optional(),
    location_address: z.string().trim().max(300).optional(),
    location_note: z.string().trim().max(200).optional(),
    location_maps_url: z
      .string()
      .trim()
      .max(500)
      .refine((v) => v === '' || /^https:\/\/\S+$/.test(v), 'Link harus diawali https://')
      .optional(),
  })
  .strict();

const toMin = (s) => Number(s.split(':')[0]) * 60 + Number(s.split(':')[1]);

async function presentSettings() {
  const s = await getSettings();
  return {
    buffer_minutes: s.buffer_minutes,
    open_time: s.open_time,
    close_time: s.close_time,
    slot_interval_minutes: s.slot_interval_minutes,
    max_unpaid_per_phone: s.max_unpaid_per_phone,
    max_duration_hours: s.max_duration_hours,
    bank_info: s.bank_info,
    timezone: s.timezone,
    ...locationOf(s),
  };
}

adminRouter.get('/settings', requireOwner, async (req, res) => {
  res.json({ settings: await presentSettings() });
});

adminRouter.put('/settings', requireOwner, validate({ body: settingsBody }), async (req, res) => {
  const current = await getSettings();
  const next = { ...current, ...req.valid.body };
  if (toMin(next.open_time) >= toMin(next.close_time)) {
    throw AppError.unprocessable('Jam buka harus sebelum jam tutup', [{ field: 'body.open_time', message: 'Harus sebelum jam tutup' }]);
  }
  if (toMin(next.close_time) > 1440) throw AppError.unprocessable('Jam tutup maksimal 24:00');
  const values = { ...req.valid.body };
  // Link Google Maps berubah -> hitung ulang koordinat untuk titik peta (link pendek di-resolve sekali di sini)
  if (values.location_maps_url !== undefined && values.location_maps_url !== current.location_maps_url) {
    values.location_coords = values.location_maps_url ? ((await resolveMapsCoords(values.location_maps_url)) ?? '') : '';
  }
  await saveSettings(values);
  res.json({ settings: await presentSettings() });
});

// ═══ Akun (🔒 owner) — T-082 / T-083 ═════════════════════════════════════════
function presentUser(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, is_active: Boolean(u.is_active), created_at: formatIso(u.created_at) };
}

adminRouter.get('/users', requireOwner, async (req, res) => {
  const rows = await select('SELECT id, name, email, role, is_active, created_at FROM users ORDER BY role, id');
  res.json({ items: rows.map(presentUser) });
});

const passwordSchema = z.string().min(8, 'Password minimal 8 karakter').max(100);

adminRouter.patch(
  '/users/:id',
  requireOwner,
  validate({
    params: idParam,
    body: z.object({ name: z.string().trim().min(2).max(100).optional(), is_active: z.boolean().optional(), password: passwordSchema.optional() }),
  }),
  async (req, res) => {
    const { id } = req.valid.params;
    const user = await selectOne('SELECT id, role FROM users WHERE id = :id', { id });
    if (!user) throw AppError.notFound('Akun tidak ditemukan', 'USER_NOT_FOUND');
    if (id === req.user.id && req.valid.body.is_active === false) {
      throw AppError.unprocessable('Anda tidak bisa menonaktifkan akun sendiri', null, 'SELF_DEACTIVATE');
    }
    const sets = [];
    const params = { id };
    if (req.valid.body.name !== undefined) {
      sets.push('name = :name');
      params.name = req.valid.body.name;
    }
    if (req.valid.body.is_active !== undefined) {
      sets.push('is_active = :isActive');
      params.isActive = req.valid.body.is_active;
    }
    if (req.valid.body.password) {
      sets.push('password_hash = :hash');
      params.hash = await bcrypt.hash(req.valid.body.password, 10);
    }
    if (sets.length) await execute(`UPDATE users SET ${sets.join(', ')} WHERE id = :id`, params);
    // Akun dinonaktifkan -> putuskan koneksi real-time-nya (token lama ditolak oleh requireAuth)
    if (req.valid.body.is_active === false) bus.emit(USER_DEACTIVATED, id);
    const updated = await selectOne('SELECT id, name, email, role, is_active, created_at FROM users WHERE id = :id', { id });
    res.json({ user: presentUser(updated) });
  },
);

adminRouter.post(
  '/users',
  requireOwner,
  validate({
    body: z.object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().toLowerCase().email(),
      password: passwordSchema,
      role: z.enum(['staff', 'owner']).default('staff'),
    }),
  }),
  async (req, res) => {
    const { name, email, password, role } = req.valid.body;
    const exists = await selectOne('SELECT id FROM users WHERE email = :email', { email });
    if (exists) throw AppError.conflict('Email sudah dipakai akun lain', null, 'EMAIL_TAKEN');
    const hash = await bcrypt.hash(password, 10);
    const { insertId } = await execute(
      'INSERT INTO users (name, email, password_hash, role) VALUES (:name, :email, :hash, :role)',
      { name, email, hash, role },
    );
    const created = await selectOne('SELECT id, name, email, role, is_active, created_at FROM users WHERE id = :id', { id: insertId });
    res.status(201).json({ user: presentUser(created) });
  },
);
