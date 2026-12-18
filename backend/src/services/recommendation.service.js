/**
 * Sistem rekomendasi kamera v1 — content-based scoring (PRD M4).
 *
 * T-105 Rancangan bobot & kontrak (kontrak API sama dengan PRD bagian M4):
 *   Request : { purpose, budget, duration:{qty_24h,qty_6h}, start_at?, preferences:{type,needs_video,beginner_friendly} }
 *   Response: { results:[{camera_model_id,name,total_price,score,available,reasons[]}], suggestions[] }
 *
 *   Filter keras (T-106):
 *     - model aktif & punya paket untuk durasi yang diminta (paket 6 jam hanya M10 & X-A3)
 *     - total harga <= anggaran x 1,10 (toleransi 10%)
 *     - tipe sesuai preferensi (bila bukan 'any')
 *     - needs_video = true -> kamera tanpa video dibuang
 *     - start_at diisi -> harus ada unit kosong (termasuk jeda 1 jam)
 *
 *   Skor 0..1 (T-107):
 *     skor = 0,60 x kecocokan_kebutuhan + 0,25 x kecocokan_harga + 0,15 x preferensi
 *     kecocokan_kebutuhan = (skor_tag 1..5 - 1) / 4            (tanpa data -> 0,5)
 *     kecocokan_harga     = r = total/anggaran
 *                           r <= 1 : 0,6 + 0,4 x r   (makin dekat anggaran makin tinggi, murah tetap baik)
 *                           r  > 1 : 1 - (r - 1) x 5  (r = 1,1 -> 0,5)
 *     preferensi          = rata-rata dari preferensi yang diisi:
 *                           beginner_friendly -> digicam/instan 1,0; mirrorless 0,6
 *                           needs_video       -> Full HD 1,0; HD 0,6
 *                           (tidak ada preferensi -> 0,5 netral)
 *
 * Bobot disimpan di WEIGHTS supaya tim DS/AE bisa menyetel ulang (T-116).
 *
 * Engine (env RECOMMENDER):
 *   v1 — skor di atas (bawaan)
 *   v2 — recommender/ (contoh KNN)
 *   ai — layanan AI tim AE (ai-service/, Random Forest + alasan Gemini), T-141.
 * v2/ai hanya mengurutkan ulang kandidat yang SUDAH lolos filter keras di atas, jadi kamera
 * tidak tersedia / di luar anggaran tidak mungkin direkomendasikan. Gagal/lambat -> fallback v1.
 */
import * as catalogRepo from '../repositories/catalog.repo.js';
import { availabilityByModel, suggestAlternatives } from './availability.service.js';
import { getSettings } from './settings.service.js';
import { validatePackages, computePrice, computeEndAt, checkOperatingHours, durationHours } from '../domain/rules.js';
import { AppError } from '../middlewares/error.js';
import { env } from '../config/env.js';
import { formatIso } from '../utils/time.js';
import { aiRecommend } from './ai.service.js';
import { toAiKebutuhan } from '../domain/aiMapping.js';

export const WEIGHTS = { purpose: 0.6, price: 0.25, preference: 0.15 };
export const BUDGET_TOLERANCE = 0.1;
export const TOP_N = 3;

const rp = (n) => `Rp${Number(n).toLocaleString('id-ID')}`;
const rpShort = (n) => (n % 1000 === 0 ? `Rp${n / 1000}rb` : rp(n));
const round2 = (x) => Math.round(x * 100) / 100;

function videoQuality(cap) {
  if (!cap) return 0;
  if (/full\s*hd|1080|4k/i.test(cap)) return 1;
  if (/hd|720/i.test(cap)) return 0.6;
  return 0.4;
}

export function priceFit(total, budget) {
  const r = total / budget;
  if (r <= 1) return 0.6 + 0.4 * r;
  return Math.max(0, 1 - (r - 1) * 5);
}

export function preferenceFit(model, prefs) {
  const parts = [];
  if (prefs.beginner_friendly) parts.push(model.type === 'mirrorless' ? 0.6 : 1);
  if (prefs.needs_video) parts.push(videoQuality(model.video_capability));
  return parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0.5;
}

/** T-108 — alasan singkat dari komponen skor. */
function buildReasons({ model, purposeTag, purposeScore, total, budget, qty24h, qty6h, packages, prefs, scheduled }) {
  const reasons = [];
  if (purposeScore >= 5) reasons.push(`Sangat cocok untuk ${purposeTag.name.toLowerCase()}`);
  else if (purposeScore >= 4) reasons.push(`Cocok untuk ${purposeTag.name.toLowerCase()}`);

  const zoom = /zoom optik (\d+)x/i.exec(model.description ?? '')?.[1];
  if (model.type === 'mirrorless' && /APS-C/i.test(model.sensor ?? '')) {
    reasons.push('Kualitas foto lebih tajam (sensor APS-C, latar bisa blur)');
  } else if (model.type === 'instant') {
    reasons.push('Foto langsung dicetak di film Instax');
  } else if (model.type === 'digicam') {
    if (['konser', 'travel'].includes(purposeTag.slug) && zoom) reasons.push(`Zoom optik ${zoom}x untuk objek jauh`);
    else if (['vintage', 'acara-sekolah', 'kegiatan-kampus'].includes(purposeTag.slug)) {
      reasons.push('Hasil foto bernuansa vintage khas digicam');
    }
  }

  if (qty6h > 0) {
    const p6 = packages.find((p) => p.code === '6h');
    if (p6) reasons.push(`Ada paket 6 jam ${rpShort(p6.price)}`);
  }

  const hours = durationHours(qty24h, qty6h);
  if (total <= budget) reasons.push(`Sesuai anggaran (${rp(total)} untuk ${hours} jam)`);
  else reasons.push(`Sedikit di atas anggaran (+${rp(total - budget)})`);

  if (prefs.beginner_friendly && model.type !== 'mirrorless') reasons.push('Mudah dipakai pemula');
  if (prefs.needs_video && model.video_capability) reasons.push(`Bisa rekam video ${model.video_capability}`);
  if (scheduled) reasons.push('Tersedia di jadwal yang kamu pilih');
  return reasons;
}

/**
 * Hitung kandidat (filter keras + skor) — dipakai v1, dan sebagai daftar
 * kandidat yang dikirim ke engine v2.
 */
async function buildCandidates(req) {
  const qty24h = req.duration.qty_24h;
  const qty6h = req.duration.qty_6h;
  const prefs = req.preferences ?? {};
  const settings = await getSettings();

  if (qty24h + qty6h < 1) throw AppError.unprocessable('Pilih minimal 1 paket sewa', null, 'NO_PACKAGE');

  const tags = await catalogRepo.listPurposeTags();
  const purposeTag = tags.find((t) => t.slug === req.purpose);
  if (!purposeTag) throw AppError.unprocessable('Kebutuhan/acara tidak dikenal', null, 'UNKNOWN_PURPOSE');

  let start = null;
  let end = null;
  if (req.start_at) {
    start = req.start_at;
    end = computeEndAt(start, qty24h, qty6h);
    const hours = checkOperatingHours(start, end, settings);
    if (!hours.ok) throw AppError.unprocessable(hours.message, null, hours.code);
  }

  const models = await catalogRepo.listModels();
  const ids = models.map((m) => m.id);
  const [pkgs, scores, images, avail] = await Promise.all([
    catalogRepo.packagesByModel(ids),
    catalogRepo.purposeScoresByModel(ids),
    catalogRepo.imagesByModel(ids),
    start ? availabilityByModel(ids, start, end) : Promise.resolve(null),
  ]);

  const maxPrice = req.budget * (1 + BUDGET_TOLERANCE);
  const rejected = { package: [], budget: [], type: [], video: [], schedule: [] };
  const candidates = [];

  for (const m of models) {
    const packages = pkgs[m.id];
    if (!validatePackages(qty24h, qty6h, packages, settings).ok) {
      rejected.package.push(m);
      continue;
    }
    const total = computePrice(qty24h, qty6h, packages).total_price;
    const purposeScore = scores[m.id]?.[req.purpose] ?? 3;
    const base = { model: m, total, purposeScore, packages };
    if (prefs.type && prefs.type !== 'any' && m.type !== prefs.type) {
      rejected.type.push(base);
      continue;
    }
    if (prefs.needs_video && !m.video_capability) {
      rejected.video.push(base);
      continue;
    }
    if (total > maxPrice) {
      rejected.budget.push(base);
      continue;
    }
    if (avail && !avail[m.id].free_unit_count) {
      rejected.schedule.push(base);
      continue;
    }

    const fPurpose = (purposeScore - 1) / 4;
    const fPrice = priceFit(total, req.budget);
    const fPref = preferenceFit(m, prefs);
    const score = WEIGHTS.purpose * fPurpose + WEIGHTS.price * fPrice + WEIGHTS.preference * fPref;

    candidates.push({
      camera_model_id: m.id,
      name: m.name,
      type: m.type,
      image_url: images[m.id]?.[0]?.url ?? null,
      total_price: total,
      score: round2(score),
      available: true,
      reasons: buildReasons({
        model: m,
        purposeTag,
        purposeScore,
        total,
        budget: req.budget,
        qty24h,
        qty6h,
        packages,
        prefs,
        scheduled: Boolean(start),
      }),
      _components: { purpose: round2(fPurpose), price: round2(fPrice), preference: round2(fPref), purpose_score: purposeScore },
      _ml: m.ml_camera_id ?? null,
    });
  }

  candidates.sort((a, b) => b.score - a.score || a.total_price - b.total_price);
  // Kamera dengan skor kebutuhan 1 ("tidak cocok") disembunyikan bila masih ada pilihan lain
  const suitable = candidates.filter((c) => c._components.purpose_score > 1);
  return { candidates: suitable.length ? suitable : candidates, rejected, purposeTag, start, qty24h, qty6h };
}

/** T-109 — saran bila tidak ada hasil: ganti jam, ganti paket, atau naikkan budget. */
async function buildSuggestions(req, { rejected, start, qty24h, qty6h }) {
  const suggestions = [];

  if (rejected.budget.length) {
    const cheapest = rejected.budget.reduce((a, b) => (a.total < b.total ? a : b));
    suggestions.push({
      type: 'budget',
      message: `Naikkan anggaran ke ${rp(cheapest.total)} untuk ${cheapest.model.name}`,
      budget: cheapest.total,
    });
    // Pilihan paling cocok untuk kebutuhan ini (bila berbeda dari yang termurah)
    const best = [...rejected.budget].sort((a, b) => b.purposeScore - a.purposeScore || a.total - b.total)[0];
    if (best.model.id !== cheapest.model.id && best.purposeScore > cheapest.purposeScore) {
      suggestions.push({
        type: 'budget',
        message: `Paling cocok untuk kebutuhan ini: ${best.model.name} (${rp(best.total)})`,
        budget: best.total,
      });
    }
  }

  if (qty6h > 0 && rejected.package.length) {
    const alt24 = qty24h + Math.ceil((qty6h * 6) / 24);
    suggestions.push({
      type: 'package',
      message: `Paket 6 jam hanya ada untuk Canon EOS M10 & Fujifilm X-A3. Coba paket ${alt24 === 1 ? '24 jam' : `${alt24} × 24 jam`}.`,
      duration: { qty_24h: alt24, qty_6h: 0 },
    });
  }

  if (start && rejected.schedule.length) {
    const best = rejected.schedule.sort((a, b) => b.purposeScore - a.purposeScore)[0];
    const alt = await suggestAlternatives(best.model.id, start, qty24h, qty6h, { days: 3 });
    if (alt.suggested_slots.length) {
      suggestions.push({
        type: 'schedule',
        message: `${best.model.name} masih kosong di jam lain`,
        camera_model_id: best.model.id,
        slots: alt.suggested_slots,
      });
    } else {
      suggestions.push({ type: 'schedule', message: 'Coba pilih tanggal atau jam lain.' });
    }
  }

  if (rejected.type.length) {
    suggestions.push({ type: 'type', message: 'Coba pilih tipe kamera "Semua tipe".' });
  }
  if (rejected.video.length && !suggestions.length) {
    suggestions.push({ type: 'video', message: 'Matikan preferensi video untuk melihat pilihan lain.' });
  }
  if (!suggestions.length) suggestions.push({ type: 'general', message: 'Coba ubah anggaran, durasi, atau jadwal.' });
  return suggestions;
}

// ── T-115 — adapter engine v2 (FastAPI) dengan fallback ke v1 ──────────────
async function scoreWithV2(req, candidates) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), env.recommender.v2TimeoutMs);
  try {
    const res = await fetch(`${env.recommender.v2Url}/recommend`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        request: { ...req, start_at: req.start_at ? formatIso(req.start_at) : null },
        candidates: candidates.map(({ _components, _ml, ...c }) => ({ ...c, components: _components })),
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`v2 HTTP ${res.status}`);
    const body = await res.json();
    const byId = Object.fromEntries((body.results ?? []).map((r) => [r.camera_model_id, r]));
    // v2 hanya boleh mengurutkan ulang kandidat yang lolos filter keras
    return candidates
      .filter((c) => byId[c.camera_model_id])
      .map((c) => ({
        ...c,
        score: round2(byId[c.camera_model_id].score),
        reasons: byId[c.camera_model_id].reasons?.length ? byId[c.camera_model_id].reasons : c.reasons,
      }))
      .sort((a, b) => b.score - a.score);
  } finally {
    clearTimeout(timer);
  }
}

// ── T-141 — adapter layanan AI tim AE dengan fallback ke v1 ────────────────
async function scoreWithAi(req, candidates) {
  const known = candidates.filter((c) => c._ml);
  if (!known.length) throw new Error('tidak ada kandidat dengan ml_camera_id');
  const body = await aiRecommend({
    kebutuhan: toAiKebutuhan(req),
    available_ids: known.map((c) => c._ml),
    top_k: Math.min(TOP_N, known.length),
    with_explanation: true,
  });
  const byMl = Object.fromEntries(known.map((c) => [c._ml, c]));
  // Urutan dari AI dipertahankan (yang masuk anggaran didahulukan, lalu skor model)
  const ranked = (body.rekomendasi ?? [])
    .filter((r) => byMl[r.camera_id])
    .map((r) => {
      const c = byMl[r.camera_id];
      const reasons = r.alasan ? [r.alasan, ...c.reasons.filter((x) => !x.startsWith('Sangat cocok') && !x.startsWith('Cocok untuk'))] : c.reasons;
      return { ...c, score: round2(r.skor), reasons: reasons.slice(0, 5), ai_reason: r.alasan ?? null };
    });
  if (!ranked.length) throw new Error('layanan AI tidak mengembalikan kandidat');
  return { ranked, model_version: body.model_version ?? null, explanation: body.sumber_penjelasan ?? null };
}

export async function recommend(req, { engine = env.recommender.engine, debug = false } = {}) {
  const ctx = await buildCandidates(req);
  let ranked = ctx.candidates;
  let usedEngine = 'v1';
  let ai = null;

  if (engine === 'v2' && ranked.length) {
    try {
      ranked = await scoreWithV2(req, ranked);
      usedEngine = 'v2';
    } catch (err) {
      if (!env.isTest) console.warn('[rekomendasi] v2 gagal, fallback ke v1:', err.message);
    }
  } else if (engine === 'ai' && ranked.length) {
    try {
      const out = await scoreWithAi(req, ranked);
      ranked = out.ranked;
      ai = { model_version: out.model_version, explanation: out.explanation };
      usedEngine = 'ai';
    } catch (err) {
      if (!env.isTest) console.warn('[rekomendasi] layanan AI gagal, fallback ke v1:', err.message);
    }
  }

  const results = ranked
    .slice(0, TOP_N)
    .map(({ _components, _ml, ...r }) => (debug ? { ...r, ml_camera_id: _ml, components: _components } : r));
  return {
    engine: usedEngine,
    ...(ai ? { ai } : {}),
    purpose: { slug: ctx.purposeTag.slug, name: ctx.purposeTag.name },
    duration: { qty_24h: ctx.qty24h, qty_6h: ctx.qty6h, hours: durationHours(ctx.qty24h, ctx.qty6h) },
    start_at: ctx.start ? formatIso(ctx.start) : null,
    results,
    suggestions: results.length ? [] : await buildSuggestions(req, ctx),
  };
}
