/**
 * T-141 — Klien layanan AI tim AE (ai-service/, kontrak DOCS/integrasi-ai-ds.md).
 *
 * Semua panggilan ke layanan AI lewat backend (bukan dari browser), sehingga:
 *  - kunci antar-server (X-API-Key) tidak pernah sampai ke browser,
 *  - ketersediaan jadwal (available_ids) dihitung dari DB dengan aturan bentrok + jeda yang sama,
 *  - hasil AI diterjemahkan ke id/harga/foto website dan kamera nonaktif tidak pernah tampil.
 */
import { env } from '../config/env.js';
import { AppError } from '../middlewares/error.js';
import * as catalogRepo from '../repositories/catalog.repo.js';
import { availabilityByModel } from './availability.service.js';
import { getSettings } from './settings.service.js';
import { computeEndAt, computePrice, checkOperatingHours, validatePackages } from '../domain/rules.js';
import { durationForModel, fromAiKebutuhan } from '../domain/aiMapping.js';
import { formatIso } from '../utils/time.js';

export class AiServiceError extends Error {
  constructor(message, { status = null, code = 'AI_UNAVAILABLE', detail = null } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

export const isAiEnabled = () => Boolean(env.ai.url);

async function callAi(path, { method = 'POST', body, timeoutMs = env.ai.timeoutMs } = {}) {
  if (!isAiEnabled()) throw new AiServiceError('Layanan AI belum diaktifkan', { code: 'AI_DISABLED' });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const headers = { accept: 'application/json' };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (env.ai.apiKey) headers['x-api-key'] = env.ai.apiKey;
    let res;
    try {
      res = await fetch(`${env.ai.url}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: ctrl.signal,
      });
    } catch (err) {
      const slow = err.name === 'AbortError';
      throw new AiServiceError(
        slow ? 'Layanan AI terlalu lama merespons' : 'Layanan AI tidak bisa dihubungi',
      );
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new AiServiceError(data?.error?.message ?? `Layanan AI HTTP ${res.status}`, {
        status: res.status,
        code: data?.error?.code ?? 'AI_ERROR',
        detail: data?.error?.detail ?? null,
      });
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/** Error layanan AI -> AppError untuk endpoint publik (pesan ramah, tanpa detail internal). */
export function toAppError(err) {
  if (!(err instanceof AiServiceError)) return err;
  if (err.code === 'AI_DISABLED') return new AppError(503, 'AI_DISABLED', 'Asisten AI belum diaktifkan.');
  if (err.status === 422 && err.code === 'VALIDATION_ERROR') {
    return AppError.unprocessable(
      'Pesan tidak bisa diproses. Coba tulis ulang ya.',
      err.detail,
      'AI_VALIDATION_ERROR',
    );
  }
  if (!env.isTest) console.warn('[ai] gagal:', err.code, err.message);
  return new AppError(503, 'AI_UNAVAILABLE', 'Asisten sedang tidak bisa dihubungi. Coba lagi sebentar ya.');
}

// ── Status (dipakai frontend untuk menampilkan/menyembunyikan widget chat) ──
const STATUS_TTL_MS = 60_000;
let statusCache = null;
let statusAt = 0;

export async function getAiStatus({ fresh = false } = {}) {
  if (!isAiEnabled()) return { enabled: false, ok: false };
  if (!fresh && statusCache && Date.now() - statusAt < STATUS_TTL_MS) return statusCache;
  try {
    const h = await callAi('/health', { method: 'GET', timeoutMs: Math.min(env.ai.timeoutMs, 10_000) });
    statusCache = {
      enabled: true,
      ok: h.status === 'ok' || Boolean(h.model_loaded),
      status: h.status,
      model_version: h.model_version ?? null,
      intent_model_version: h.intent_model_version ?? null,
      llm_configured: Boolean(h.llm_configured),
    };
  } catch {
    // Server AI bisa "tidur" (cold start): tetap tampilkan widget, chat akan mencoba lagi
    statusCache = { enabled: true, ok: false, status: 'unreachable' };
  }
  statusAt = Date.now();
  return statusCache;
}

export function resetAiStatusCache() {
  statusCache = null;
  statusAt = 0;
}

// ── Rekomendasi (dipakai engine 'ai' di recommendation.service) ─────────────
export function aiRecommend(body) {
  return callAi('/api/v1/recommend', { body });
}

// ── Kalimat bebas -> isian form ─────────────────────────────────────────────
export async function parseNeed(text) {
  try {
    const out = await callAi('/api/v1/parse-need', { body: { text } });
    return {
      form: fromAiKebutuhan(out.kebutuhan ?? {}),
      kebutuhan: out.kebutuhan ?? {},
      field_kosong: out.field_kosong ?? [],
      di_luar_konteks: Boolean(out.di_luar_konteks),
      pesan: out.pesan ?? null,
      sumber: out.sumber ?? null,
    };
  } catch (err) {
    throw toAppError(err);
  }
}

// ── Asisten chat ────────────────────────────────────────────────────────────
async function catalogForAi() {
  const models = (await catalogRepo.listModels()).filter((m) => m.ml_camera_id);
  const ids = models.map((m) => m.id);
  const [pkgs, images] = await Promise.all([
    catalogRepo.packagesByModel(ids),
    catalogRepo.imagesByModel(ids),
  ]);
  return { models, pkgs, images, byMl: Object.fromEntries(models.map((m) => [m.ml_camera_id, m])) };
}

/**
 * ml_camera_id yang punya unit kosong untuk jadwal ini (aturan bentrok + jeda sama dengan booking).
 * Durasi diambil dari konteks chat; kamera tanpa paket 6 jam dihitung 24 jam.
 */
export async function availableMlIds(startAt, durasi, catalog) {
  const settings = await getSettings();
  const groups = new Map();
  for (const m of catalog.models) {
    const d = durationForModel(durasi, catalog.pkgs[m.id]);
    if (!validatePackages(d.qty_24h, d.qty_6h, catalog.pkgs[m.id], settings).ok) continue;
    const key = `${d.qty_24h}:${d.qty_6h}`;
    if (!groups.has(key)) groups.set(key, { ...d, models: [] });
    groups.get(key).models.push(m);
  }
  const free = [];
  for (const g of groups.values()) {
    const end = computeEndAt(startAt, g.qty_24h, g.qty_6h);
    const hours = checkOperatingHours(startAt, end, settings);
    if (!hours.ok) throw AppError.unprocessable(hours.message, null, hours.code);
    const avail = await availabilityByModel(
      g.models.map((m) => m.id),
      startAt,
      end,
    );
    for (const m of g.models) if (avail[m.id]?.free_unit_count > 0) free.push(m.ml_camera_id);
  }
  return free;
}

/** Kartu rekomendasi AI -> data website (id, foto, harga resmi, parameter prefill booking). */
export function enrichRecommendations(rekomendasi, durasi, catalog, startAt = null) {
  return (rekomendasi ?? [])
    .map((r) => {
      const m = catalog.byMl[r.camera_id];
      if (!m) return null; // kamera nonaktif / belum dikenal website: jangan ditampilkan
      const d = durationForModel(durasi, catalog.pkgs[m.id]);
      return {
        camera_id: r.camera_id,
        camera_model_id: m.id,
        name: m.name,
        type: m.type,
        image_url: catalog.images[m.id]?.[0]?.url ?? null,
        score: r.skor,
        in_budget: r.dalam_budget,
        reason: r.alasan ?? null,
        qty_24h: d.qty_24h,
        qty_6h: d.qty_6h,
        total_price: computePrice(d.qty_24h, d.qty_6h, catalog.pkgs[m.id]).total_price,
        start_at: startAt ? formatIso(startAt) : null,
      };
    })
    .filter(Boolean);
}

export async function chat({ pesan, riwayat = [], konteks = null, start_at: startAt = null }) {
  const catalog = await catalogForAi();
  const durasi = konteks?.kebutuhan?.durasi ?? null;

  // Jadwal dipilih customer (aksi pilih_tanggal): hitung kamera yang kosong, termasuk cek jam operasional
  const availableIds = startAt ? await availableMlIds(startAt, durasi, catalog) : null;

  let out;
  try {
    out = await callAi('/api/v1/chat', { body: { pesan, riwayat, konteks, available_ids: availableIds } });
  } catch (err) {
    throw toAppError(err);
  }

  return {
    reply: out.balasan,
    intent: out.intent,
    confidence: out.confidence,
    action: out.aksi,
    quick_replies: out.saran_balasan ?? [],
    recommendations: enrichRecommendations(
      out.rekomendasi,
      out.konteks?.kebutuhan?.durasi ?? durasi,
      catalog,
      startAt,
    ),
    // Disimpan frontend apa adanya dan dikirim lagi di pesan berikutnya (server tidak menyimpan percakapan)
    context: out.konteks ?? null,
    form: fromAiKebutuhan(out.konteks?.kebutuhan ?? {}),
    off_topic: Boolean(out.di_luar_konteks),
    source: out.sumber_jawaban ?? null,
    model_version: out.model_version ?? null,
    schedule: startAt ? { start_at: formatIso(startAt), available_count: availableIds.length } : null,
  };
}
