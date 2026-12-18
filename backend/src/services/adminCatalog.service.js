/**
 * Kelola katalog (owner): T-076 kamera, T-077 paket/harga, T-078 unit,
 * T-079 foto, T-080 skor tag kebutuhan.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { withTransaction, select, selectOne, execute } from '../db/index.js';
import * as catalogRepo from '../repositories/catalog.repo.js';
import { AppError } from '../middlewares/error.js';
import { emitAfterCommit, bus, EVENTS } from '../realtime/bus.js';
import { HOLDING_STATUSES } from '../domain/rules.js';
import { nowWib, toDbDateTime, formatIso } from '../utils/time.js';
import { env } from '../config/env.js';

const HOLDING_SQL = HOLDING_STATUSES.map((s) => `'${s}'`).join(',');

function catalogChanged(modelId, t) {
  const payload = { camera_model_id: modelId, reason: 'catalog' };
  if (t) emitAfterCommit(t, EVENTS.AVAILABILITY_CHANGED, payload);
  else bus.emit(EVENTS.AVAILABILITY_CHANGED, payload);
}

// ── T-076 kamera ────────────────────────────────────────────────────────────
export async function listCamerasAdmin() {
  const models = await catalogRepo.listModels({ includeInactive: true });
  const ids = models.map((m) => m.id);
  const [pkgs, images, scores, units] = await Promise.all([
    catalogRepo.packagesByModel(ids, { activeOnly: false }),
    catalogRepo.imagesByModel(ids),
    catalogRepo.purposeScoresByModel(ids),
    ids.length
      ? select('SELECT id, camera_model_id, unit_code, color, condition_note, status FROM camera_units WHERE camera_model_id IN (:ids) ORDER BY id', { ids })
      : [],
  ]);
  return models.map((m) => ({
    ...m,
    created_at: formatIso(m.created_at),
    updated_at: formatIso(m.updated_at),
    packages: pkgs[m.id],
    images: images[m.id],
    scores: scores[m.id],
    units: units.filter((u) => u.camera_model_id === m.id),
  }));
}

export async function getCameraAdmin(id) {
  const all = await listCamerasAdmin();
  const cam = all.find((c) => c.id === id);
  if (!cam) throw AppError.notFound('Kamera tidak ditemukan', 'CAMERA_NOT_FOUND');
  return cam;
}

const MODEL_FIELDS = ['name', 'brand', 'type', 'ml_camera_id', 'resolution_mp', 'sensor', 'video_capability', 'description', 'is_active'];

export async function createCamera(input) {
  const id = await withTransaction(async (t) => {
    const { insertId } = await execute(
      `INSERT INTO camera_models (name, brand, type, ml_camera_id, resolution_mp, sensor, video_capability, description, is_active)
       VALUES (:name, :brand, :type, :ml_camera_id, :resolution_mp, :sensor, :video_capability, :description, :is_active)`,
      { ...Object.fromEntries(MODEL_FIELDS.map((f) => [f, input[f] ?? null])), is_active: input.is_active ?? true },
      t,
    );
    await upsertPackagesTx(insertId, input.packages, t);
    for (const u of input.units ?? []) {
      await execute(
        'INSERT INTO camera_units (camera_model_id, unit_code, color, condition_note) VALUES (:id, :code, :color, :note)',
        { id: insertId, code: u.unit_code, color: u.color ?? null, note: u.condition_note ?? null },
        t,
      );
    }
    catalogChanged(insertId, t);
    return insertId;
  });
  return getCameraAdmin(id);
}

export async function updateCamera(id, input) {
  await catalogRepo.getModel(id, { includeInactive: true }).then((m) => {
    if (!m) throw AppError.notFound('Kamera tidak ditemukan', 'CAMERA_NOT_FOUND');
  });
  const fields = MODEL_FIELDS.filter((f) => input[f] !== undefined);
  if (fields.length) {
    await execute(
      `UPDATE camera_models SET ${fields.map((f) => `${f} = :${f}`).join(', ')} WHERE id = :id`,
      { id, ...Object.fromEntries(fields.map((f) => [f, input[f]])) },
    );
  }
  catalogChanged(id);
  return getCameraAdmin(id);
}

// ── T-077 paket & harga ─────────────────────────────────────────────────────
async function upsertPackagesTx(modelId, packages, t) {
  for (const p of packages ?? []) {
    await execute(
      `INSERT INTO camera_packages (camera_model_id, code, duration_hours, price, is_active)
       VALUES (:modelId, :code, :hours, :price, :active)
       ON DUPLICATE KEY UPDATE price = VALUES(price), is_active = VALUES(is_active)`,
      { modelId, code: p.code, hours: p.code === '6h' ? 6 : 24, price: p.price, active: p.is_active ?? true },
      t,
    );
  }
  const active = await selectOne(
    'SELECT COUNT(*) AS n FROM camera_packages WHERE camera_model_id = :modelId AND is_active = TRUE',
    { modelId },
    t,
  );
  if (!Number(active.n)) {
    throw AppError.unprocessable('Kamera wajib punya minimal 1 paket aktif (biasanya paket 24 jam)', null, 'NO_ACTIVE_PACKAGE');
  }
}

/** Harga baru tidak mengubah booking lama karena booking menyimpan price snapshot. */
export async function updatePackages(modelId, packages) {
  const m = await catalogRepo.getModel(modelId, { includeInactive: true });
  if (!m) throw AppError.notFound('Kamera tidak ditemukan', 'CAMERA_NOT_FOUND');
  await withTransaction(async (t) => {
    await upsertPackagesTx(modelId, packages, t);
    catalogChanged(modelId, t);
  });
  return getCameraAdmin(modelId);
}

// ── T-078 unit ──────────────────────────────────────────────────────────────
async function futureHoldingBookings(unitId) {
  const rows = await select(
    `SELECT id, booking_code, start_at, end_at, status FROM bookings
     WHERE camera_unit_id = :unitId AND status IN (${HOLDING_SQL}) AND end_at > :now ORDER BY start_at`,
    { unitId, now: toDbDateTime(nowWib()) },
  );
  return rows.map((r) => ({ ...r, id: Number(r.id), start_at: formatIso(r.start_at), end_at: formatIso(r.end_at) }));
}

export async function listUnits() {
  return select(
    `SELECT u.id, u.camera_model_id, m.name AS model_name, u.unit_code, u.color, u.condition_note, u.status,
       (SELECT COUNT(*) FROM bookings b WHERE b.camera_unit_id = u.id) AS booking_count
     FROM camera_units u JOIN camera_models m ON m.id = u.camera_model_id ORDER BY m.id, u.id`,
  ).then((rows) => rows.map((r) => ({ ...r, booking_count: Number(r.booking_count) })));
}

export async function createUnit(input) {
  const m = await catalogRepo.getModel(input.camera_model_id, { includeInactive: true });
  if (!m) throw AppError.notFound('Kamera tidak ditemukan', 'CAMERA_NOT_FOUND');
  const { insertId } = await execute(
    `INSERT INTO camera_units (camera_model_id, unit_code, color, condition_note, status)
     VALUES (:camera_model_id, :unit_code, :color, :condition_note, :status)`,
    {
      camera_model_id: input.camera_model_id,
      unit_code: input.unit_code,
      color: input.color ?? null,
      condition_note: input.condition_note ?? null,
      status: input.status ?? 'active',
    },
  );
  catalogChanged(input.camera_model_id);
  return (await listUnits()).find((u) => u.id === insertId);
}

export async function updateUnit(id, input) {
  const unit = await catalogRepo.getUnit(id);
  if (!unit) throw AppError.notFound('Unit tidak ditemukan', 'UNIT_NOT_FOUND');
  const fields = ['unit_code', 'color', 'condition_note', 'status'].filter((f) => input[f] !== undefined);
  if (fields.length) {
    await execute(`UPDATE camera_units SET ${fields.map((f) => `${f} = :${f}`).join(', ')} WHERE id = :id`, { id, ...input });
  }
  catalogChanged(unit.camera_model_id);
  const updated = (await listUnits()).find((u) => u.id === id);
  // Unit dinonaktifkan/servis tapi masih punya booking ke depan -> beri peringatan
  const warnings = input.status && input.status !== 'active' ? await futureHoldingBookings(id) : [];
  return { unit: updated, affected_bookings: warnings };
}

/** R8: unit yang punya riwayat booking tidak boleh dihapus. */
export async function deleteUnit(id) {
  const unit = await catalogRepo.getUnit(id);
  if (!unit) throw AppError.notFound('Unit tidak ditemukan', 'UNIT_NOT_FOUND');
  const used = await selectOne('SELECT COUNT(*) AS n FROM bookings WHERE camera_unit_id = :id', { id });
  if (Number(used.n) > 0) {
    throw AppError.conflict(
      'Unit ini punya riwayat booking sehingga tidak bisa dihapus. Ubah statusnya menjadi nonaktif.',
      null,
      'UNIT_HAS_BOOKINGS',
    );
  }
  await execute('DELETE FROM camera_units WHERE id = :id', { id });
  catalogChanged(unit.camera_model_id);
}

// ── T-079 foto ──────────────────────────────────────────────────────────────
export async function addImage(modelId, { url, file }) {
  const m = await catalogRepo.getModel(modelId, { includeInactive: true });
  if (!m) throw AppError.notFound('Kamera tidak ditemukan', 'CAMERA_NOT_FOUND');
  const finalUrl = file ? `/uploads/cameras/${file.filename}` : url;
  if (!finalUrl) throw AppError.unprocessable('Unggah file foto atau isi URL foto', null, 'NO_IMAGE');

  await withTransaction(async (t) => {
    const existing = await selectOne(
      'SELECT COUNT(*) AS n, COALESCE(MAX(sort_order), -1) AS max_order FROM camera_images WHERE camera_model_id = :modelId',
      { modelId },
      t,
    );
    const isPrimary = Number(existing.n) === 0;
    await execute(
      'INSERT INTO camera_images (camera_model_id, url, is_primary, sort_order) VALUES (:modelId, :url, :isPrimary, :order)',
      { modelId, url: finalUrl, isPrimary, order: Number(existing.max_order) + 1 },
      t,
    );
  });
  catalogChanged(modelId);
  return getCameraAdmin(modelId);
}

async function getImage(id) {
  const img = await selectOne('SELECT id, camera_model_id, url, is_primary, sort_order FROM camera_images WHERE id = :id', { id });
  if (!img) throw AppError.notFound('Foto tidak ditemukan', 'IMAGE_NOT_FOUND');
  return img;
}

/** Set foto utama (hanya satu per model), urutan, dan/atau geser satu langkah (move: 'up'|'down'). */
export async function updateImage(id, { is_primary: isPrimary, sort_order: sortOrder, move }) {
  const img = await getImage(id);
  await withTransaction(async (t) => {
    if (isPrimary) {
      await execute('UPDATE camera_images SET is_primary = (id = :id) WHERE camera_model_id = :modelId', { id, modelId: img.camera_model_id }, t);
    }
    if (sortOrder !== undefined) {
      await execute('UPDATE camera_images SET sort_order = :sortOrder WHERE id = :id', { id, sortOrder }, t);
    }
    if (move) {
      const all = await select(
        'SELECT id FROM camera_images WHERE camera_model_id = :modelId ORDER BY sort_order, id FOR UPDATE',
        { modelId: img.camera_model_id },
        t,
      );
      const ids = all.map((r) => r.id);
      const i = ids.indexOf(id);
      const j = move === 'up' ? i - 1 : i + 1;
      if (i >= 0 && j >= 0 && j < ids.length) {
        [ids[i], ids[j]] = [ids[j], ids[i]];
        for (const [k, imgId] of ids.entries()) {
          await execute('UPDATE camera_images SET sort_order = :k WHERE id = :imgId', { k, imgId }, t);
        }
      }
    }
  });
  catalogChanged(img.camera_model_id);
  return getCameraAdmin(img.camera_model_id);
}

/** Ganti file/URL satu foto tanpa mengubah status foto utama & urutannya. */
export async function replaceImage(id, { url, file }) {
  const img = await getImage(id);
  const finalUrl = file ? `/uploads/cameras/${file.filename}` : url;
  if (!finalUrl) throw AppError.unprocessable('Unggah file foto pengganti atau isi URL foto', null, 'NO_IMAGE');
  await execute('UPDATE camera_images SET url = :url WHERE id = :id', { id, url: finalUrl });
  if (img.url !== finalUrl && img.url.startsWith('/uploads/')) {
    await fs.unlink(path.resolve(env.uploadDir, img.url.replace(/^\/uploads\//, ''))).catch(() => {});
  }
  catalogChanged(img.camera_model_id);
  return getCameraAdmin(img.camera_model_id);
}

export async function deleteImage(id) {
  const img = await getImage(id);
  await withTransaction(async (t) => {
    await execute('DELETE FROM camera_images WHERE id = :id', { id }, t);
    if (img.is_primary) {
      // Jadikan foto berikutnya sebagai foto utama
      await execute(
        `UPDATE camera_images SET is_primary = TRUE WHERE camera_model_id = :modelId ORDER BY sort_order, id LIMIT 1`,
        { modelId: img.camera_model_id },
        t,
      );
    }
  });
  if (img.url.startsWith('/uploads/')) {
    const filePath = path.resolve(env.uploadDir, img.url.replace(/^\/uploads\//, ''));
    await fs.unlink(filePath).catch(() => {});
  }
  catalogChanged(img.camera_model_id);
  return getCameraAdmin(img.camera_model_id);
}

// ── T-080 skor tag kebutuhan ────────────────────────────────────────────────
export async function updateScores(modelId, scores) {
  const m = await catalogRepo.getModel(modelId, { includeInactive: true });
  if (!m) throw AppError.notFound('Kamera tidak ditemukan', 'CAMERA_NOT_FOUND');
  const tags = await catalogRepo.listPurposeTags();
  const bySlug = Object.fromEntries(tags.map((t) => [t.slug, t.id]));
  const unknown = Object.keys(scores).filter((s) => !bySlug[s]);
  if (unknown.length) throw AppError.unprocessable(`Tag tidak dikenal: ${unknown.join(', ')}`, null, 'UNKNOWN_TAG');

  await withTransaction(async (t) => {
    for (const [slug, score] of Object.entries(scores)) {
      await execute(
        `INSERT INTO camera_purpose_scores (camera_model_id, purpose_tag_id, score) VALUES (:modelId, :tagId, :score)
         ON DUPLICATE KEY UPDATE score = VALUES(score)`,
        { modelId, tagId: bySlug[slug], score },
        t,
      );
    }
  });
  return getCameraAdmin(modelId);
}
