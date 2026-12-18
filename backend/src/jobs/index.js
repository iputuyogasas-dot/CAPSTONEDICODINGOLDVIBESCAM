/**
 * Penjadwal (PRD 12): node-cron tiap 5 menit, zona Asia/Jakarta.
 *   T-103 auto-expire booking belum dibayar (lewat 23.59 WIB hari H) -> KEDALUWARSA
 *   T-104 deteksi booking terlambat kembali -> event booking:late (sekali per booking)
 *
 * Aman dijalankan berulang/bersamaan: perubahan status lewat state machine yang
 * mengunci baris booking; booking yang sudah berubah dilewati.
 */
import cron from 'node-cron';
import { select, execute } from '../db/index.js';
import { changeStatus } from '../services/adminBooking.service.js';
import * as bookingRepo from '../repositories/booking.repo.js';
import { bookingEventPayload } from '../services/booking.service.js';
import { bus, EVENTS } from '../realtime/bus.js';
import { nowWib, toDbDateTime, formatIso } from '../utils/time.js';
import { AppError } from '../middlewares/error.js';

export const LATE_NOTE = 'Terlambat dikembalikan (terdeteksi sistem)';

// ── T-103 ──────────────────────────────────────────────────────────────────
export async function runExpireJob() {
  const rows = await select(
    `SELECT id FROM bookings
     WHERE status = 'MENUNGGU_PEMBAYARAN' AND expires_at IS NOT NULL AND expires_at <= :now
     ORDER BY expires_at LIMIT 500`,
    { now: toDbDateTime(nowWib()) },
  );
  let expired = 0;
  for (const { id } of rows) {
    try {
      await changeStatus(
        Number(id),
        { action: 'expire', note: 'Belum dibayar sampai 23.59 WIB hari pengambilan' },
        null,
        { system: true },
      );
      expired++;
    } catch (err) {
      // Sudah diubah proses lain (mis. owner konfirmasi tepat sebelum cron) -> lewati
      if (!(err instanceof AppError)) throw err;
    }
  }
  return { checked: rows.length, expired };
}

// ── T-104 ──────────────────────────────────────────────────────────────────
export async function runLateJob() {
  const now = nowWib();
  // Belum pernah ditandai terlambat sejak jam kembali terakhir (perpanjangan -> bisa ditandai lagi)
  const rows = await select(
    `SELECT b.id FROM bookings b
     WHERE b.status = 'SEDANG_DISEWA' AND b.end_at < :now
       AND NOT EXISTS (
         SELECT 1 FROM booking_status_logs l
         WHERE l.booking_id = b.id AND l.note = :note AND l.changed_at >= b.end_at)`,
    { now: toDbDateTime(now), note: LATE_NOTE },
  );
  for (const { id } of rows) {
    await execute(
      `INSERT INTO booking_status_logs (booking_id, from_status, to_status, note, changed_by, changed_at)
       VALUES (:id, 'SEDANG_DISEWA', 'SEDANG_DISEWA', :note, NULL, :now)`,
      { id, note: LATE_NOTE, now: toDbDateTime(now) },
    );
    const b = await bookingRepo.getBookingById(Number(id));
    const payload = {
      ...bookingEventPayload(b),
      late_minutes: now.diff(b.end_at, 'minute'),
      detected_at: formatIso(now),
      action: 'late',
      actor_id: null,
    };
    bus.emit(EVENTS.BOOKING_LATE, payload);
    bus.emit(EVENTS.BOOKING_UPDATED, payload);
  }
  return { late: rows.length };
}

export async function runAllJobs() {
  const expire = await runExpireJob();
  const late = await runLateJob();
  return { ...expire, ...late };
}

export function startJobs() {
  let running = false;
  const tick = async () => {
    if (running) return; // cegah tumpang tindih bila satu putaran lambat
    running = true;
    try {
      const r = await runAllJobs();
      if (r.expired || r.late) console.log(`[cron] kedaluwarsa=${r.expired} terlambat=${r.late}`);
    } catch (err) {
      console.error('[cron] gagal:', err);
    } finally {
      running = false;
    }
  };
  const task = cron.schedule('*/5 * * * *', tick, { timezone: 'Asia/Jakarta' });
  tick(); // jalankan sekali saat server start
  return { stop: () => task.stop(), tick };
}
