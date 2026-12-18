import { select, selectOne, execute } from '../db/index.js';
import { HOLDING_STATUSES } from '../domain/rules.js';
import { toDbDateTime, nowWib, toWib } from '../utils/time.js';

const HOLDING_SQL = HOLDING_STATUSES.map((s) => `'${s}'`).join(',');

/**
 * Kondisi "booking masih menahan unit" (R6 + A-02):
 * status penahan, kecuali MENUNGGU_PEMBAYARAN yang sudah lewat expires_at
 * (belum sempat diubah cron menjadi KEDALUWARSA).
 */
export const HOLDING_CONDITION = `b.status IN (${HOLDING_SQL})
  AND NOT (b.status = 'MENUNGGU_PEMBAYARAN' AND b.expires_at IS NOT NULL AND b.expires_at <= :now)`;

/**
 * T-037 — Cek bentrok per unit (ERD R6).
 * Bentrok bila start_baru < end_lama + jeda DAN end_baru + jeda > start_lama.
 */
export async function findConflict({ unitId, startAt, endAt, bufferMinutes, excludeId = null }, transaction) {
  return selectOne(
    `SELECT b.id, b.booking_code, b.start_at, b.end_at, b.status, b.source
     FROM bookings b
     WHERE b.camera_unit_id = :unitId
       AND ${HOLDING_CONDITION}
       AND (:excludeId IS NULL OR b.id <> :excludeId)
       AND :startAt < DATE_ADD(b.end_at, INTERVAL :buffer MINUTE)
       AND DATE_ADD(:endAt, INTERVAL :buffer MINUTE) > b.start_at
     ORDER BY b.start_at
     LIMIT 1`,
    {
      unitId,
      startAt: toDbDateTime(startAt),
      endAt: toDbDateTime(endAt),
      buffer: bufferMinutes,
      excludeId,
      now: toDbDateTime(nowWib()),
    },
    transaction,
  );
}

/** Semua bentrok (untuk pesan blokir/perpanjang). */
export async function findConflicts({ unitId, startAt, endAt, bufferMinutes, excludeId = null }, transaction) {
  return select(
    `SELECT b.id, b.booking_code, b.start_at, b.end_at, b.status, b.source, b.customer_name
     FROM bookings b
     WHERE b.camera_unit_id = :unitId
       AND ${HOLDING_CONDITION}
       AND (:excludeId IS NULL OR b.id <> :excludeId)
       AND :startAt < DATE_ADD(b.end_at, INTERVAL :buffer MINUTE)
       AND DATE_ADD(:endAt, INTERVAL :buffer MINUTE) > b.start_at
     ORDER BY b.start_at`,
    {
      unitId,
      startAt: toDbDateTime(startAt),
      endAt: toDbDateTime(endAt),
      buffer: bufferMinutes,
      excludeId,
      now: toDbDateTime(nowWib()),
    },
    transaction,
  );
}

/**
 * Booking penahan pada unit-unit tertentu yang bersinggungan dengan [from, to].
 * Dipakai untuk menghitung slot & ketersediaan di memori.
 */
export async function holdingBookingsInRange({ unitIds, from, to, excludeId = null }) {
  if (!unitIds.length) return [];
  return select(
    `SELECT b.id, b.camera_unit_id, b.start_at, b.end_at, b.status, b.expires_at
     FROM bookings b
     WHERE b.camera_unit_id IN (:unitIds)
       AND ${HOLDING_CONDITION}
       AND (:excludeId IS NULL OR b.id <> :excludeId)
       AND b.start_at < :to AND b.end_at > :from
     ORDER BY b.start_at`,
    { unitIds, from: toDbDateTime(from), to: toDbDateTime(to), excludeId, now: toDbDateTime(nowWib()) },
  );
}

/**
 * Pastikan baris counter hari ini ada. Dipanggil SEBELUM transaksi booking dibuka
 * (INSERT IGNORE di koneksi terpisah, hanya benar-benar menyisipkan sekali per hari).
 */
export async function ensureCodeCounter(prefix) {
  await execute(
    'INSERT IGNORE INTO booking_code_counters (prefix, code_date, last_seq) VALUES (:prefix, :d, 0)',
    { prefix, d: nowWib().format('YYYYMMDD') },
  );
}

/**
 * T-039 — Kode booking berikutnya, format PREFIX-YYYYMMDD-NNNN (tanggal dibuat, WIB).
 * Mengunci baris counter (FOR UPDATE) di dalam transaksi booking. Dipanggil setelah
 * unit dikunci, sehingga urutan kunci selalu unit -> counter (bebas deadlock).
 * Rollback booking ikut mengembalikan counter (nomor tidak bolong).
 */
export async function nextBookingCode(prefix, transaction) {
  const datePart = nowWib().format('YYYYMMDD');
  const params = { prefix, d: datePart };
  let row = await selectOne(
    'SELECT last_seq FROM booking_code_counters WHERE prefix = :prefix AND code_date = :d FOR UPDATE',
    params,
    transaction,
  );
  if (!row) {
    // Fallback bila ensureCodeCounter belum dipanggil (mis. tengah malam tepat berganti hari)
    await execute(
      'INSERT IGNORE INTO booking_code_counters (prefix, code_date, last_seq) VALUES (:prefix, :d, 0)',
      params,
      transaction,
    );
    row = await selectOne(
      'SELECT last_seq FROM booking_code_counters WHERE prefix = :prefix AND code_date = :d FOR UPDATE',
      params,
      transaction,
    );
  }
  const next = Number(row.last_seq) + 1;
  await execute(
    'UPDATE booking_code_counters SET last_seq = :next WHERE prefix = :prefix AND code_date = :d',
    { ...params, next },
    transaction,
  );
  return `${prefix}-${datePart}-${String(next).padStart(4, '0')}`;
}

const INSERT_COLUMNS = [
  'booking_code',
  'camera_unit_id',
  'qty_24h',
  'qty_6h',
  'price_24h_snapshot',
  'price_6h_snapshot',
  'total_price',
  'customer_name',
  'customer_phone',
  'notes',
  'start_at',
  'end_at',
  'status',
  'source',
  'expires_at',
  'created_by',
];

/** Insert booking dengan retry bila kode booking bentrok (UNIQUE). */
export async function insertBooking(data, prefix, transaction) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const bookingCode = await nextBookingCode(prefix, transaction);
    const values = {
      ...data,
      booking_code: bookingCode,
      start_at: toDbDateTime(data.start_at),
      end_at: toDbDateTime(data.end_at),
      expires_at: toDbDateTime(data.expires_at),
    };
    try {
      const { insertId } = await execute(
        `INSERT INTO bookings (${INSERT_COLUMNS.join(', ')})
         VALUES (${INSERT_COLUMNS.map((c) => `:${c}`).join(', ')})`,
        Object.fromEntries(INSERT_COLUMNS.map((c) => [c, values[c] ?? null])),
        transaction,
      );
      return { id: insertId, booking_code: bookingCode };
    } catch (err) {
      const dupCode =
        err?.name === 'SequelizeUniqueConstraintError' ||
        err?.original?.code === 'ER_DUP_ENTRY' ||
        err?.parent?.code === 'ER_DUP_ENTRY';
      if (!dupCode) throw err;
    }
  }
  throw new Error('Gagal membuat kode booking unik');
}

export async function insertStatusLog({ bookingId, fromStatus, toStatus, note = null, changedBy = null }, transaction) {
  await execute(
    `INSERT INTO booking_status_logs (booking_id, from_status, to_status, note, changed_by, changed_at)
     VALUES (:bookingId, :fromStatus, :toStatus, :note, :changedBy, :changedAt)`,
    { bookingId, fromStatus, toStatus, note, changedBy, changedAt: toDbDateTime(nowWib()) },
    transaction,
  );
}

/** T-042 — jumlah booking belum dibayar yang masih aktif per nomor WA. */
export async function countActiveUnpaidByPhone(phone, transaction) {
  const row = await selectOne(
    `SELECT COUNT(*) AS n FROM bookings
     WHERE customer_phone = :phone AND status = 'MENUNGGU_PEMBAYARAN'
       AND (expires_at IS NULL OR expires_at > :now)`,
    { phone, now: toDbDateTime(nowWib()) },
    transaction,
  );
  return Number(row?.n ?? 0);
}

export const BOOKING_SELECT = `
  SELECT b.*, u.unit_code, u.color AS unit_color, u.camera_model_id,
         m.name AS model_name, m.type AS model_type,
         cu.name AS created_by_name
  FROM bookings b
  JOIN camera_units u ON u.id = b.camera_unit_id
  JOIN camera_models m ON m.id = u.camera_model_id
  LEFT JOIN users cu ON cu.id = b.created_by`;

export async function getBookingById(id, transaction, { forUpdate = false } = {}) {
  if (forUpdate) {
    // Kunci baris booking dulu (tanpa JOIN agar lock hanya di bookings)
    await selectOne('SELECT id FROM bookings WHERE id = :id FOR UPDATE', { id }, transaction);
  }
  return selectOne(`${BOOKING_SELECT} WHERE b.id = :id`, { id }, transaction);
}

export async function getBookingByCode(code) {
  return selectOne(`${BOOKING_SELECT} WHERE b.booking_code = :code`, { code });
}

export async function listStatusLogs(bookingId) {
  return select(
    `SELECT l.id, l.from_status, l.to_status, l.note, l.changed_by, l.changed_at, u.name AS changed_by_name
     FROM booking_status_logs l LEFT JOIN users u ON u.id = l.changed_by
     WHERE l.booking_id = :bookingId ORDER BY l.changed_at, l.id`,
    { bookingId },
  );
}

/** Kunci baris unit (SELECT ... FOR UPDATE). Mengembalikan unit bila aktif. */
export async function lockUnit(unitId, transaction, { requireActive = true } = {}) {
  return selectOne(
    `SELECT id, camera_model_id, unit_code, color, status FROM camera_units
     WHERE id = :unitId ${requireActive ? "AND status = 'active'" : ''} FOR UPDATE`,
    { unitId },
    transaction,
  );
}

export function isLate(booking, now = nowWib()) {
  return booking.status === 'SEDANG_DISEWA' && toWib(booking.end_at).isBefore(now);
}
