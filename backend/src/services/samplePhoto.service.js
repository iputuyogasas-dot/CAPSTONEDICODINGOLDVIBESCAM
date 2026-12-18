/**
 * T-136/T-137 — Hasil foto dari customer.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { select, selectOne, execute, withTransaction } from '../db/index.js';
import * as catalogRepo from '../repositories/catalog.repo.js';
import { AppError } from '../middlewares/error.js';
import { env } from '../config/env.js';
import { formatIso } from '../utils/time.js';

function present(p) {
  return {
    id: p.id,
    camera_model_id: p.camera_model_id,
    model_name: p.model_name,
    url: p.url,
    caption: p.caption,
    credit: p.credit,
    is_published: Boolean(p.is_published),
    sort_order: p.sort_order,
    created_at: formatIso(p.created_at),
  };
}

const SELECT = `SELECT s.*, m.name AS model_name FROM camera_sample_photos s
  JOIN camera_models m ON m.id = s.camera_model_id`;

/** Publik: hanya foto yang ditampilkan & kamera aktif. */
export async function listPublic({ cameraModelId, limit = 24, offset = 0 } = {}) {
  const where = ['s.is_published = TRUE', 'm.is_active = TRUE'];
  const params = { limit, offset };
  if (cameraModelId) {
    where.push('s.camera_model_id = :cameraModelId');
    params.cameraModelId = cameraModelId;
  }
  const whereSql = where.join(' AND ');
  const [rows, count] = await Promise.all([
    select(`${SELECT} WHERE ${whereSql} ORDER BY s.sort_order, s.id DESC LIMIT :limit OFFSET :offset`, params),
    selectOne(
      `SELECT COUNT(*) AS n FROM camera_sample_photos s JOIN camera_models m ON m.id = s.camera_model_id WHERE ${whereSql}`,
      params,
    ),
  ]);
  return { items: rows.map(present), total: Number(count.n) };
}

/** Jumlah foto publik per model (untuk filter galeri). */
export async function countsByModel() {
  const rows = await select(
    `SELECT m.id, m.name, COUNT(s.id) AS n FROM camera_models m
     LEFT JOIN camera_sample_photos s ON s.camera_model_id = m.id AND s.is_published = TRUE
     WHERE m.is_active = TRUE GROUP BY m.id ORDER BY m.id`,
  );
  return rows.map((r) => ({ camera_model_id: r.id, name: r.name, count: Number(r.n) }));
}

export async function listAdmin(modelId) {
  const rows = await select(`${SELECT} WHERE s.camera_model_id = :modelId ORDER BY s.sort_order, s.id DESC`, { modelId });
  return rows.map(present);
}

export async function addPhotos(modelId, { files = [], url, caption, credit }, actor) {
  const m = await catalogRepo.getModel(modelId, { includeInactive: true });
  if (!m) throw AppError.notFound('Kamera tidak ditemukan', 'CAMERA_NOT_FOUND');
  const urls = files.map((f) => `/uploads/samples/${f.filename}`);
  if (url) urls.push(url);
  if (!urls.length) throw AppError.unprocessable('Unggah minimal 1 foto atau isi URL foto', null, 'NO_IMAGE');

  await withTransaction(async (t) => {
    // Foto baru tampil paling depan
    await execute(
      'UPDATE camera_sample_photos SET sort_order = sort_order + :n WHERE camera_model_id = :modelId',
      { n: urls.length, modelId },
      t,
    );
    for (const [i, u] of urls.entries()) {
      await execute(
        `INSERT INTO camera_sample_photos (camera_model_id, url, caption, credit, sort_order, created_by)
         VALUES (:modelId, :url, :caption, :credit, :order, :actor)`,
        { modelId, url: u, caption: caption ?? null, credit: credit ?? null, order: i, actor: actor?.id ?? null },
        t,
      );
    }
  });
  return listAdmin(modelId);
}

async function getPhoto(id) {
  const p = await selectOne('SELECT * FROM camera_sample_photos WHERE id = :id', { id });
  if (!p) throw AppError.notFound('Foto tidak ditemukan', 'PHOTO_NOT_FOUND');
  return p;
}

export async function updatePhoto(id, input) {
  const p = await getPhoto(id);
  const fields = ['caption', 'credit', 'is_published'].filter((f) => input[f] !== undefined);
  if (fields.length) {
    await execute(
      `UPDATE camera_sample_photos SET ${fields.map((f) => `${f} = :${f}`).join(', ')} WHERE id = :id`,
      { id, ...input },
    );
  }
  if (input.move) await movePhoto(p, input.move);
  return listAdmin(p.camera_model_id);
}

/** Geser urutan satu langkah ('up' = lebih depan). */
async function movePhoto(p, dir) {
  await withTransaction(async (t) => {
    const all = await select(
      'SELECT id FROM camera_sample_photos WHERE camera_model_id = :m ORDER BY sort_order, id DESC FOR UPDATE',
      { m: p.camera_model_id },
      t,
    );
    const ids = all.map((r) => r.id);
    const i = ids.indexOf(p.id);
    const j = dir === 'up' ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    for (const [k, id] of ids.entries()) {
      await execute('UPDATE camera_sample_photos SET sort_order = :k WHERE id = :id', { k, id }, t);
    }
  });
}

export async function removeUploadedFile(url) {
  if (!url?.startsWith('/uploads/')) return;
  const filePath = path.resolve(env.uploadDir, url.replace(/^\/uploads\//, ''));
  await fs.unlink(filePath).catch(() => {});
}

export async function deletePhoto(id) {
  const p = await getPhoto(id);
  await execute('DELETE FROM camera_sample_photos WHERE id = :id', { id });
  await removeUploadedFile(p.url);
  return listAdmin(p.camera_model_id);
}
