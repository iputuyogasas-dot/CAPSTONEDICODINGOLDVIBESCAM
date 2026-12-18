/**
 * T-141 — Penerjemah antara kontrak website (PRD M4) dan kontrak layanan AI tim AE
 * (ai-service/docs/kontrak_api.md v1.0). Fungsi murni, tanpa DB, supaya mudah diuji.
 *
 *   Website (purpose slug, preferences, paket)  <->  AE (acara, gaya, pengalaman, durasi, budget)
 *
 * Pemetaan mengikuti laporan impor data DS di ai-service/data/ds/laporan_impor_ds.md:
 * travel -> liburan, vintage/daily -> sehari_hari, SMA/pemula -> pemula, >3 hari -> 3_hari.
 */

export const AI_BUDGET_MIN = 10_000;
export const AI_BUDGET_MAX = 5_000_000;

/** Slug tag kebutuhan website -> enum `acara` AE. Tag baru buatan owner -> sehari_hari. */
export const PURPOSE_TO_ACARA = {
  wisuda: 'wisuda',
  'acara-sekolah': 'acara_sekolah',
  'kegiatan-kampus': 'acara_sekolah',
  konser: 'konser',
  travel: 'liburan',
  'konten-vlog': 'konten',
  vintage: 'sehari_hari',
  'foto-instan': 'sehari_hari',
};

const ACARA_TO_PURPOSE = {
  wisuda: 'wisuda',
  acara_sekolah: 'acara-sekolah',
  konser: 'konser',
  liburan: 'travel',
  konten: 'konten-vlog',
  sehari_hari: 'vintage',
};

const GAYA_TO_TYPE = { instan: 'instant', vintage: 'digicam', jernih: 'any' };

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** Gaya foto AE dari tag kebutuhan + preferensi tipe kamera. */
export function toAiGaya(purpose, prefs = {}) {
  if (prefs.type === 'instant' || purpose === 'foto-instan') return 'instan';
  if (prefs.type === 'digicam' || purpose === 'vintage') return 'vintage';
  return 'jernih';
}

/** Paket website (jumlah blok 24 jam + 6 jam) -> enum `durasi` AE. Lebih dari 3 hari dikirim 3_hari. */
export function toAiDurasi(qty24h, qty6h) {
  if (qty24h === 0 && qty6h === 1) return '6_jam';
  const days = Math.ceil((qty24h * 24 + qty6h * 6) / 24);
  return `${clamp(days, 1, 3)}_hari`;
}

/** Enum `durasi` AE -> paket website. */
export function fromAiDurasi(durasi) {
  if (!durasi) return null;
  if (durasi === '6_jam') return { qty_24h: 0, qty_6h: 1 };
  const days = Number.parseInt(durasi, 10);
  return Number.isInteger(days) && days > 0 ? { qty_24h: days, qty_6h: 0 } : null;
}

/**
 * Paket yang dipakai satu model untuk durasi AE. Kamera tanpa paket 6 jam (digicam, Instax)
 * dihitung 24 jam, sama dengan aturan harga di layanan AI (kontrak bagian 5).
 */
export function durationForModel(durasi, packages = []) {
  const d = fromAiDurasi(durasi) ?? { qty_24h: 1, qty_6h: 0 };
  if (d.qty_6h > 0 && !packages.some((p) => p.code === '6h')) return { qty_24h: 1, qty_6h: 0 };
  return d;
}

/** Request rekomendasi website -> `kebutuhan` AE. */
export function toAiKebutuhan(req) {
  const prefs = req.preferences ?? {};
  return {
    acara: PURPOSE_TO_ACARA[req.purpose] ?? 'sehari_hari',
    gaya: toAiGaya(req.purpose, prefs),
    pengalaman: prefs.beginner_friendly ? 'pemula' : 'menengah',
    durasi: toAiDurasi(req.duration.qty_24h, req.duration.qty_6h),
    budget: clamp(Math.round(req.budget), AI_BUDGET_MIN, AI_BUDGET_MAX),
  };
}

/**
 * `kebutuhan` AE (hasil parse-need / konteks chat, boleh sebagian null) -> isian form rekomendasi
 * website. Field yang tidak diketahui bernilai null supaya frontend tidak menimpa isian customer.
 */
export function fromAiKebutuhan(k = {}) {
  let purpose = k.acara ? (ACARA_TO_PURPOSE[k.acara] ?? null) : null;
  if (k.gaya === 'instan' && (!k.acara || k.acara === 'sehari_hari')) purpose = 'foto-instan';
  else if (k.gaya === 'vintage' && !k.acara) purpose = 'vintage';
  return {
    purpose,
    type: k.gaya ? (GAYA_TO_TYPE[k.gaya] ?? null) : null,
    beginner_friendly: k.pengalaman ? k.pengalaman === 'pemula' : null,
    duration: fromAiDurasi(k.durasi),
    budget: Number.isFinite(k.budget) ? k.budget : null,
  };
}
