/**
 * Aturan bisnis murni (tanpa DB) — mudah diuji unit test (T-122).
 *
 * T-033 durasi & jam kembali, T-034 jam operasional, T-035 validasi paket,
 * T-036 harga + snapshot + saran hemat, T-040 expires_at.
 */
import { toWib, minutesOfDay, endOfDayWib, nowWib } from '../utils/time.js';

export const HOLDING_STATUSES = ['MENUNGGU_PEMBAYARAN', 'DIKONFIRMASI', 'SEDANG_DISEWA', 'BLOKIR'];
export const FINAL_STATUSES = ['SELESAI', 'DITOLAK', 'DIBATALKAN', 'KEDALUWARSA'];

// ── T-033 ──────────────────────────────────────────────────────────────────
export function durationHours(qty24h, qty6h) {
  return qty24h * 24 + qty6h * 6;
}

export function computeEndAt(startAt, qty24h, qty6h) {
  return toWib(startAt).add(durationHours(qty24h, qty6h), 'hour');
}

// ── T-034 ──────────────────────────────────────────────────────────────────
/**
 * Cek jam ambil & jam kembali di jam operasional (analysis A-03):
 *   - open <= jam ambil < close
 *   - open <= jam kembali <= close, dengan 00:00 dianggap 24:00 (=close bila close 24:00)
 *   - jam ambil kelipatan slot_interval_minutes (dihitung dari 00:00)
 *   - jam ambil tidak di masa lalu (kecuali allowPast)
 *
 * @returns {{ ok: true } | { ok: false, code: string, message: string }}
 */
export function checkOperatingHours(startAt, endAt, settings, { allowPast = false, checkInterval = true } = {}) {
  const start = toWib(startAt);
  const end = toWib(endAt);
  const { open_minutes: open, close_minutes: close, open_time, close_time } = settings;
  const range = `${open_time}–${close_time} WIB`;

  const s = minutesOfDay(start);
  if (s < open || s >= close) {
    return { ok: false, code: 'PICKUP_OUTSIDE_HOURS', message: `Jam ambil harus di jam operasional ${range}` };
  }
  if (checkInterval && s % settings.slot_interval_minutes !== 0) {
    return {
      ok: false,
      code: 'INVALID_SLOT',
      message: `Jam ambil harus kelipatan ${settings.slot_interval_minutes} menit (mis. 08.00, 08.30)`,
    };
  }

  let e = minutesOfDay(end);
  if (e === 0) e = 1440;
  if (e < open || e > close) {
    return {
      ok: false,
      code: 'RETURN_OUTSIDE_HOURS',
      message: `Jam kembali (${end.format('HH.mm')}) di luar jam operasional ${range}`,
    };
  }

  if (!allowPast && start.isBefore(nowWib())) {
    return { ok: false, code: 'PICKUP_IN_PAST', message: 'Jam ambil sudah lewat' };
  }
  return { ok: true };
}

// ── T-035 ──────────────────────────────────────────────────────────────────
/**
 * @param packages daftar paket aktif model: [{ code: '6h'|'24h', price, is_active }]
 * @returns {{ ok: true } | { ok: false, code, message }}
 */
export function validatePackages(qty24h, qty6h, packages, settings) {
  const active = Object.fromEntries(packages.filter((p) => p.is_active).map((p) => [p.code, p]));
  if (qty24h + qty6h < 1) {
    return { ok: false, code: 'NO_PACKAGE', message: 'Pilih minimal 1 paket sewa' };
  }
  if (qty6h > 0 && !active['6h']) {
    return { ok: false, code: 'PACKAGE_6H_UNAVAILABLE', message: 'Kamera ini tidak punya paket 6 jam' };
  }
  if (qty24h > 0 && !active['24h']) {
    return { ok: false, code: 'PACKAGE_24H_UNAVAILABLE', message: 'Paket 24 jam untuk kamera ini sedang tidak aktif' };
  }
  const max = settings?.max_duration_hours ?? 168;
  if (durationHours(qty24h, qty6h) > max) {
    return { ok: false, code: 'DURATION_TOO_LONG', message: `Durasi sewa maksimal ${max} jam` };
  }
  return { ok: true };
}

// ── T-036 ──────────────────────────────────────────────────────────────────
/**
 * Total harga + snapshot + saran paket lebih hemat.
 * Saran muncul bila biaya paket 6 jam >= harga 1 paket 24 jam
 * (mis. 2 x 6 jam Rp100rb > 24 jam Rp90rb).
 */
export function computePrice(qty24h, qty6h, packages) {
  const byCode = Object.fromEntries(packages.map((p) => [p.code, p]));
  const price24 = byCode['24h']?.price ?? null;
  const price6 = byCode['6h']?.price ?? null;
  const total = qty24h * (price24 ?? 0) + qty6h * (price6 ?? 0);

  let cheaperAlternative = null;
  if (qty6h > 0 && price24 !== null && price6 !== null && qty6h * price6 >= price24) {
    const alt24 = qty24h + Math.ceil((qty6h * 6) / 24);
    const altTotal = alt24 * price24;
    if (altTotal <= total) {
      cheaperAlternative = {
        qty_24h: alt24,
        qty_6h: 0,
        total_price: altTotal,
        duration_hours: alt24 * 24,
        saving: total - altTotal,
        message: `Paket ${alt24 === 1 ? '24 jam' : `${alt24} × 24 jam`} lebih hemat: Rp${altTotal.toLocaleString('id-ID')} untuk ${alt24 * 24} jam`,
      };
    }
  }

  return {
    total_price: total,
    price_24h_snapshot: qty24h > 0 ? price24 : null,
    price_6h_snapshot: qty6h > 0 ? price6 : null,
    cheaper_alternative: cheaperAlternative,
  };
}

// ── T-040 ──────────────────────────────────────────────────────────────────
/** Batas bayar = 23:59:59 WIB pada tanggal jam ambil. */
export function computeExpiresAt(startAt) {
  return endOfDayWib(startAt);
}

// ── Konflik di memori (sama dengan query R6) ───────────────────────────────
/** true bila [start,end] + jeda bertabrakan dengan booking lain. */
export function overlapsWithBuffer(startNew, endNew, startOld, endOld, bufferMinutes) {
  const sNew = toWib(startNew).valueOf();
  const eNew = toWib(endNew).valueOf();
  const sOld = toWib(startOld).valueOf();
  const eOld = toWib(endOld).valueOf();
  const buf = bufferMinutes * 60_000;
  return sNew < eOld + buf && eNew + buf > sOld;
}

/** Booking yang masih menahan unit pada waktu `now` (abaikan MENUNGGU_PEMBAYARAN kedaluwarsa, A-02). */
export function isHolding(booking, now = nowWib()) {
  if (!HOLDING_STATUSES.includes(booking.status)) return false;
  if (booking.status === 'MENUNGGU_PEMBAYARAN' && booking.expires_at) {
    return toWib(booking.expires_at).isAfter(now);
  }
  return true;
}
