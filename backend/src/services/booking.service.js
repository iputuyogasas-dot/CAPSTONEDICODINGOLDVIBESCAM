/**
 * T-038 alokasi unit dalam transaksi, T-042 batas belum bayar, T-045 booking web.
 */
import { withTransaction } from '../db/index.js';
import * as catalogRepo from '../repositories/catalog.repo.js';
import * as bookingRepo from '../repositories/booking.repo.js';
import { getSettings } from './settings.service.js';
import { suggestAlternatives } from './availability.service.js';
import {
  computeEndAt,
  checkOperatingHours,
  validatePackages,
  computePrice,
  computeExpiresAt,
  durationHours,
} from '../domain/rules.js';
import { AppError } from '../middlewares/error.js';
import { emitAfterCommit, EVENTS } from '../realtime/bus.js';
import { normalizePhone, maskPhone } from '../utils/phone.js';
import { formatIso, toWib } from '../utils/time.js';

export const DEPOSIT_REMINDER =
  'Bawa jaminan identitas asli (KTP / kartu pelajar / KTM) saat pengambilan kamera.';

/** Payload event real-time ringkas (tanpa nomor WA lengkap). */
export function bookingEventPayload(b) {
  return {
    id: b.id,
    booking_code: b.booking_code,
    status: b.status,
    source: b.source,
    camera_unit_id: b.camera_unit_id,
    camera_model_id: b.camera_model_id,
    unit_code: b.unit_code,
    model_name: b.model_name,
    customer_name: b.customer_name,
    start_at: formatIso(b.start_at),
    end_at: formatIso(b.end_at),
    total_price: b.total_price,
  };
}

export function availabilityPayload(b, extra = {}) {
  return {
    camera_model_id: b.camera_model_id,
    camera_unit_id: b.camera_unit_id,
    start_at: formatIso(b.start_at),
    end_at: formatIso(b.end_at),
    ...extra,
  };
}

/**
 * T-038 — Coba unit satu per satu (urut id) di dalam satu transaksi:
 * kunci baris unit (FOR UPDATE) -> cek bentrok -> insert ke unit pertama yang lolos.
 * Dua request bersamaan untuk unit yang sama akan antre di row lock, sehingga
 * request kedua melihat booking pertama dan ditolak (NF1).
 *
 * @returns booking lengkap (hasil JOIN) yang baru dibuat
 */
export async function allocateAndCreate({ modelId, unitId = null, startAt, endAt, data, prefix = 'OVC', actorId = null, logNote = null }) {
  const settings = await getSettings();
  const units = unitId
    ? [{ id: unitId }]
    : ((await catalogRepo.activeUnitsByModel([modelId]))[modelId] ?? []);

  if (!units.length) {
    throw AppError.conflict('Tidak ada unit aktif untuk kamera ini', null, 'NO_ACTIVE_UNIT');
  }

  // Baris counter kode booking hari ini dibuat di luar transaksi (lihat migrasi 009)
  await bookingRepo.ensureCodeCounter(prefix);

  return withTransaction(async (t) => {
    const conflicts = [];
    for (const unit of units) {
      const locked = await bookingRepo.lockUnit(unit.id, t);
      if (!locked || (modelId && locked.camera_model_id !== modelId)) continue;

      const conflict = await bookingRepo.findConflict(
        { unitId: locked.id, startAt, endAt, bufferMinutes: settings.buffer_minutes },
        t,
      );
      if (conflict) {
        conflicts.push({ unit_code: locked.unit_code, booking_code: conflict.booking_code });
        continue;
      }

      const { id } = await bookingRepo.insertBooking(
        { ...data, camera_unit_id: locked.id, start_at: startAt, end_at: endAt, created_by: actorId },
        prefix,
        t,
      );
      await bookingRepo.insertStatusLog(
        { bookingId: id, fromStatus: null, toStatus: data.status, note: logNote, changedBy: actorId },
        t,
      );
      const booking = await bookingRepo.getBookingById(id, t);
      emitAfterCommit(t, EVENTS.BOOKING_CREATED, { ...bookingEventPayload(booking), actor_id: actorId });
      emitAfterCommit(t, EVENTS.AVAILABILITY_CHANGED, availabilityPayload(booking));
      return booking;
    }
    throw AppError.conflict(
      'Kamera tidak tersedia di jam tersebut (sudah dipesan atau masih dalam jeda 1 jam)',
      { conflicts },
      'SLOT_UNAVAILABLE',
    );
  });
}

/** Validasi umum model + paket + jam. Dipakai booking web & manual. */
export async function prepareBooking({ modelId, qty24h, qty6h, startAt, allowPast = false }) {
  const model = await catalogRepo.getModel(modelId);
  if (!model) throw AppError.notFound('Kamera tidak ditemukan', 'CAMERA_NOT_FOUND');

  const settings = await getSettings();
  const packages = (await catalogRepo.packagesByModel([modelId]))[modelId];

  const pk = validatePackages(qty24h, qty6h, packages, settings);
  if (!pk.ok) throw AppError.unprocessable(pk.message, null, pk.code);

  const start = toWib(startAt);
  const end = computeEndAt(start, qty24h, qty6h);
  const hours = checkOperatingHours(start, end, settings, { allowPast });
  if (!hours.ok) throw AppError.unprocessable(hours.message, null, hours.code);

  const price = computePrice(qty24h, qty6h, packages);
  return { model, settings, packages, start, end, price };
}

/** T-045 — Booking dari website customer. */
export async function createWebBooking(input) {
  const phone = normalizePhone(input.customer_phone);
  if (!phone) {
    throw AppError.unprocessable('Nomor WhatsApp tidak valid (contoh: 081234567890)', [
      { field: 'body.customer_phone', message: 'Nomor WhatsApp tidak valid' },
    ]);
  }

  const { model, settings, start, end, price } = await prepareBooking({
    modelId: input.camera_model_id,
    qty24h: input.qty_24h,
    qty6h: input.qty_6h,
    startAt: input.start_at,
  });

  // T-042 — batas booking belum dibayar per nomor WA
  const unpaid = await bookingRepo.countActiveUnpaidByPhone(phone);
  if (unpaid >= settings.max_unpaid_per_phone) {
    throw AppError.tooMany(
      `Nomor ini masih punya ${unpaid} pesanan yang belum dibayar. Selesaikan pembayaran atau hubungi admin dulu.`,
      null,
      'UNPAID_LIMIT',
    );
  }

  let booking;
  try {
    booking = await allocateAndCreate({
      modelId: model.id,
      startAt: start,
      endAt: end,
      data: {
        qty_24h: input.qty_24h,
        qty_6h: input.qty_6h,
        price_24h_snapshot: price.price_24h_snapshot,
        price_6h_snapshot: price.price_6h_snapshot,
        total_price: price.total_price,
        customer_name: input.customer_name,
        customer_phone: phone,
        notes: input.notes ?? null,
        status: 'MENUNGGU_PEMBAYARAN',
        source: 'web',
        expires_at: computeExpiresAt(start),
      },
    });
  } catch (err) {
    if (err instanceof AppError && err.code === 'SLOT_UNAVAILABLE') {
      const suggestions = await suggestAlternatives(model.id, start, input.qty_24h, input.qty_6h);
      throw AppError.conflict(err.message, suggestions, 'SLOT_UNAVAILABLE');
    }
    throw err;
  }

  return { ...publicBooking(booking, settings), cheaper_alternative: price.cheaper_alternative };
}

/** Bentuk data booking untuk customer (tanpa unit internal & nomor lengkap). */
export function publicBooking(b, settings) {
  return {
    booking_code: b.booking_code,
    status: b.status,
    camera: { id: b.camera_model_id, name: b.model_name, type: b.model_type },
    qty_24h: b.qty_24h,
    qty_6h: b.qty_6h,
    duration_hours: durationHours(b.qty_24h, b.qty_6h),
    start_at: formatIso(b.start_at),
    end_at: formatIso(b.end_at),
    total_price: b.total_price,
    customer_name: b.customer_name,
    customer_phone_masked: maskPhone(b.customer_phone),
    expires_at: b.expires_at ? formatIso(b.expires_at) : null,
    payment_instructions: settings.bank_info,
    deposit_reminder: DEPOSIT_REMINDER,
    created_at: formatIso(b.created_at),
  };
}
