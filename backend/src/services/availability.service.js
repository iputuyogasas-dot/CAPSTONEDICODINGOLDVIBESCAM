/**
 * T-043 ketersediaan model, T-046 slot jam ambil, T-044 saran jam & kamera lain.
 */
import * as catalogRepo from '../repositories/catalog.repo.js';
import * as bookingRepo from '../repositories/booking.repo.js';
import { getSettings } from './settings.service.js';
import {
  computeEndAt,
  checkOperatingHours,
  durationHours,
  overlapsWithBuffer,
  validatePackages,
  computePrice,
} from '../domain/rules.js';
import { toWib, dateWib, nowWib, formatIso, formatDate } from '../utils/time.js';

/** Unit mana saja yang kosong untuk [start, end] (berdasarkan daftar booking penahan). */
function freeUnitsFrom(units, bookings, startAt, endAt, bufferMinutes) {
  return units.filter(
    (u) =>
      !bookings.some(
        (b) => b.camera_unit_id === u.id && overlapsWithBuffer(startAt, endAt, b.start_at, b.end_at, bufferMinutes),
      ),
  );
}

/**
 * T-043 — Unit kosong per model pada rentang [startAt, endAt].
 * @returns {Promise<Record<number, {free_unit_count:number, total_units:number, free_unit_ids:number[]}>>}
 */
export async function availabilityByModel(modelIds, startAt, endAt, { excludeId = null } = {}) {
  const settings = await getSettings();
  const unitsByModel = await catalogRepo.activeUnitsByModel(modelIds);
  const allUnits = Object.values(unitsByModel).flat();
  const buffer = settings.buffer_minutes;
  const bookings = await bookingRepo.holdingBookingsInRange({
    unitIds: allUnits.map((u) => u.id),
    from: toWib(startAt).subtract(buffer, 'minute'),
    to: toWib(endAt).add(buffer, 'minute'),
    excludeId,
  });
  const out = {};
  for (const id of modelIds) {
    const units = unitsByModel[id] ?? [];
    const free = freeUnitsFrom(units, bookings, startAt, endAt, buffer);
    out[id] = { free_unit_count: free.length, total_units: units.length, free_unit_ids: free.map((u) => u.id) };
  }
  return out;
}

export async function isModelAvailable(modelId, startAt, endAt) {
  const res = await availabilityByModel([modelId], startAt, endAt);
  return res[modelId].free_unit_count > 0;
}

/**
 * T-046 — Daftar jam ambil pada tanggal tertentu untuk satu model.
 * Booking diambil sekali per rentang lalu dihitung di memori.
 */
export async function getSlots(modelId, date, qty24h, qty6h, { allowPast = false } = {}) {
  const settings = await getSettings();
  const dur = durationHours(qty24h, qty6h);
  const dayStart = dateWib(date);
  const buffer = settings.buffer_minutes;
  const unitsByModel = await catalogRepo.activeUnitsByModel([modelId]);
  const units = unitsByModel[modelId] ?? [];
  const bookings = await bookingRepo.holdingBookingsInRange({
    unitIds: units.map((u) => u.id),
    from: dayStart.subtract(buffer, 'minute'),
    to: dayStart.add(1, 'day').add(dur, 'hour').add(buffer, 'minute'),
  });

  const now = nowWib();
  const slots = [];
  for (let m = settings.open_minutes; m < settings.close_minutes; m += settings.slot_interval_minutes) {
    const start = dayStart.add(m, 'minute');
    const end = computeEndAt(start, qty24h, qty6h);
    let reason = null;
    let free = [];
    const hours = checkOperatingHours(start, end, settings, { allowPast: true });
    if (!hours.ok) reason = 'outside_hours';
    else if (!allowPast && start.isBefore(now)) reason = 'past';
    else {
      free = freeUnitsFrom(units, bookings, start, end, buffer);
      if (!free.length) reason = 'booked';
    }
    slots.push({
      time: start.format('HH:mm'),
      start_at: formatIso(start),
      end_at: formatIso(end),
      available: reason === null,
      reason,
      free_units: free.length,
    });
  }
  return { date, duration_hours: dur, total_units: units.length, slots };
}

/**
 * T-044 — Saran saat pemesanan ditolak:
 *   - suggested_slots: jam ambil tersedia terdekat (maks 3) untuk model yang sama,
 *     dicari di tanggal yang diminta lalu hari-hari berikutnya (maks `days` hari).
 *   - alternative_models: model lain yang tersedia di jam yang diminta & mendukung paketnya.
 */
export async function suggestAlternatives(modelId, startAt, qty24h, qty6h, { days = 7, excludeModel = true } = {}) {
  const start = toWib(startAt);
  const requestedMs = start.valueOf();
  const suggested = [];

  for (let i = 0; i < days && suggested.length < 3; i++) {
    const date = formatDate(start.add(i, 'day'));
    const { slots } = await getSlots(modelId, date, qty24h, qty6h);
    const available = slots
      .filter((s) => s.available)
      .map((s) => ({ ...s, diff: Math.abs(toWib(s.start_at).valueOf() - requestedMs) }));
    if (!available.length) continue;
    available.sort((a, b) => a.diff - b.diff);
    for (const s of available) {
      if (suggested.length >= 3) break;
      suggested.push({ start_at: s.start_at, end_at: s.end_at, time: s.time, date });
    }
  }
  suggested.sort((a, b) => toWib(a.start_at).valueOf() - toWib(b.start_at).valueOf());

  // Model lain di jam yang sama
  const end = computeEndAt(start, qty24h, qty6h);
  const models = (await catalogRepo.listModels()).filter((m) => !excludeModel || m.id !== modelId);
  const ids = models.map((m) => m.id);
  const [pkgs, avail, images] = await Promise.all([
    catalogRepo.packagesByModel(ids),
    availabilityByModel(ids, start, end),
    catalogRepo.imagesByModel(ids),
  ]);
  const settings = await getSettings();
  const alternatives = [];
  for (const m of models) {
    if (!validatePackages(qty24h, qty6h, pkgs[m.id], settings).ok) continue;
    if (!avail[m.id].free_unit_count) continue;
    alternatives.push({
      camera_model_id: m.id,
      name: m.name,
      type: m.type,
      image_url: images[m.id]?.[0]?.url ?? null,
      total_price: computePrice(qty24h, qty6h, pkgs[m.id]).total_price,
    });
  }

  return { suggested_slots: suggested, alternative_models: alternatives };
}
