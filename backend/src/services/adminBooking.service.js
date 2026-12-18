/**
 * Layanan booking untuk dashboard owner & karyawan.
 * T-067 daftar, T-068 detail, T-069 ubah status, T-070 ringkasan, T-071 manual,
 * T-072 blokir, T-073 perpanjang, T-074 pindah unit, T-075 timeline.
 */
import { withTransaction, select, selectOne, execute } from '../db/index.js';
import * as bookingRepo from '../repositories/booking.repo.js';
import * as catalogRepo from '../repositories/catalog.repo.js';
import { getSettings } from './settings.service.js';
import { allocateAndCreate, prepareBooking, bookingEventPayload, availabilityPayload } from './booking.service.js';
import { resolveTransition, allowedActions } from '../domain/statusMachine.js';
import { HOLDING_STATUSES, FINAL_STATUSES, computeExpiresAt, durationHours } from '../domain/rules.js';
import { AppError } from '../middlewares/error.js';
import { emitAfterCommit, EVENTS } from '../realtime/bus.js';
import { normalizePhone } from '../utils/phone.js';
import { toWib, nowWib, formatIso, toDbDateTime, dateWib, minutesOfDay } from '../utils/time.js';

const iso = (d) => (d ? formatIso(d) : null);

/** Bentuk data booking untuk dashboard. */
export function adminBooking(b, now = nowWib()) {
  const start = toWib(b.start_at);
  return {
    id: Number(b.id),
    booking_code: b.booking_code,
    status: b.status,
    source: b.source,
    camera_model_id: b.camera_model_id,
    model_name: b.model_name,
    model_type: b.model_type,
    camera_unit_id: b.camera_unit_id,
    unit_code: b.unit_code,
    unit_color: b.unit_color,
    qty_24h: b.qty_24h,
    qty_6h: b.qty_6h,
    duration_hours: durationHours(b.qty_24h, b.qty_6h),
    price_24h_snapshot: b.price_24h_snapshot,
    price_6h_snapshot: b.price_6h_snapshot,
    total_price: b.total_price,
    customer_name: b.customer_name,
    customer_phone: b.customer_phone,
    notes: b.notes,
    start_at: iso(b.start_at),
    end_at: iso(b.end_at),
    expires_at: iso(b.expires_at),
    deposit_type: b.deposit_type,
    picked_up_at: iso(b.picked_up_at),
    returned_at: iso(b.returned_at),
    created_by: b.created_by,
    created_by_name: b.created_by_name ?? null,
    created_at: iso(b.created_at),
    updated_at: iso(b.updated_at),
    // Kondisi turunan (bukan status DB)
    is_late: bookingRepo.isLate(b, now),
    is_unpaid_past_pickup: b.status === 'MENUNGGU_PEMBAYARAN' && start.isBefore(now),
    allowed_actions: allowedActions(b.status),
  };
}

// ── T-067 ──────────────────────────────────────────────────────────────────
export async function listBookings(f) {
  const where = [];
  const params = { now: toDbDateTime(nowWib()) };

  if (f.status?.length) {
    where.push('b.status IN (:status)');
    params.status = f.status;
  }
  if (f.source) {
    where.push('b.source = :source');
    params.source = f.source;
  } else if (!f.include_blocks) {
    where.push("b.source <> 'block'");
  }
  if (f.camera_model_id) {
    where.push('u.camera_model_id = :modelId');
    params.modelId = f.camera_model_id;
  }
  if (f.camera_unit_id) {
    where.push('b.camera_unit_id = :unitId');
    params.unitId = f.camera_unit_id;
  }
  // Rentang tanggal: booking yang masa sewanya bersinggungan dengan [from, to]
  if (f.date_from) {
    where.push('b.end_at > :from');
    params.from = toDbDateTime(dateWib(f.date_from));
  }
  if (f.date_to) {
    where.push('b.start_at < :to');
    params.to = toDbDateTime(dateWib(f.date_to).add(1, 'day'));
  }
  if (f.q) {
    where.push('(b.booking_code LIKE :q OR b.customer_name LIKE :q OR b.customer_phone LIKE :q)');
    params.q = `%${f.q}%`;
  }
  if (f.flag === 'late') where.push("b.status = 'SEDANG_DISEWA' AND b.end_at < :now");
  if (f.flag === 'unpaid_past_pickup') where.push("b.status = 'MENUNGGU_PEMBAYARAN' AND b.start_at < :now");

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const order = f.sort === 'start_asc' ? 'b.start_at ASC' : f.sort === 'created_desc' ? 'b.created_at DESC' : 'b.start_at DESC';
  const pageSize = f.page_size ?? 20;
  const page = f.page ?? 1;

  const [rows, count] = await Promise.all([
    select(`${bookingRepo.BOOKING_SELECT} ${whereSql} ORDER BY ${order}, b.id DESC LIMIT :limit OFFSET :offset`, {
      ...params,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    }),
    selectOne(
      `SELECT COUNT(*) AS n FROM bookings b JOIN camera_units u ON u.id = b.camera_unit_id ${whereSql}`,
      params,
    ),
  ]);
  const now = nowWib();
  const total = Number(count.n);
  return {
    items: rows.map((b) => adminBooking(b, now)),
    page,
    page_size: pageSize,
    total,
    total_pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ── T-068 ──────────────────────────────────────────────────────────────────
export async function getBookingDetail(id) {
  const b = await bookingRepo.getBookingById(id);
  if (!b) throw AppError.notFound('Booking tidak ditemukan', 'BOOKING_NOT_FOUND');
  const logs = await bookingRepo.listStatusLogs(id);
  // Unit lain dari model yang sama (untuk pindah unit)
  const units = await select(
    `SELECT id, unit_code, color, status FROM camera_units WHERE camera_model_id = :modelId ORDER BY id`,
    { modelId: b.camera_model_id },
  );
  return {
    booking: adminBooking(b),
    logs: logs.map((l) => ({
      id: Number(l.id),
      from_status: l.from_status,
      to_status: l.to_status,
      note: l.note,
      changed_by: l.changed_by,
      changed_by_name: l.changed_by
        ? l.changed_by_name
        : !l.from_status && b.source === 'web'
          ? 'Customer (website)'
          : 'Sistem',
      changed_at: iso(l.changed_at),
    })),
    model_units: units,
  };
}

// ── T-069 ──────────────────────────────────────────────────────────────────
/**
 * Ubah status lewat state machine. Mengunci baris booking (FOR UPDATE).
 * `system: true` dipakai cron (changed_by = NULL).
 */
export async function changeStatus(id, { action, deposit_type: depositType, note }, actor, { system = false } = {}) {
  return withTransaction(async (t) => {
    const b = await bookingRepo.getBookingById(id, t, { forUpdate: true });
    if (!b) throw AppError.notFound('Booking tidak ditemukan', 'BOOKING_NOT_FOUND');

    const tr = resolveTransition(b.status, action, { system });
    if (!tr.ok) throw AppError.conflict(tr.message, null, 'INVALID_TRANSITION');

    const now = nowWib();
    const sets = ['status = :to'];
    const params = { id, to: tr.to };
    if (action === 'pickup') {
      if (!depositType) {
        throw AppError.unprocessable('Pilih jenis jaminan yang diterima', [
          { field: 'body.deposit_type', message: 'Wajib diisi saat tandai diambil' },
        ]);
      }
      sets.push('deposit_type = :depositType', 'picked_up_at = :now');
      params.depositType = depositType;
      params.now = toDbDateTime(now);
    }
    if (action === 'complete') {
      sets.push('returned_at = :now');
      params.now = toDbDateTime(now);
    }
    if (action === 'expire' && b.expires_at && toWib(b.expires_at).isAfter(now)) {
      throw AppError.conflict('Booking belum melewati batas bayar', null, 'NOT_EXPIRED');
    }

    await execute(`UPDATE bookings SET ${sets.join(', ')} WHERE id = :id`, params, t);
    await bookingRepo.insertStatusLog(
      { bookingId: id, fromStatus: b.status, toStatus: tr.to, note: note ?? null, changedBy: actor?.id ?? null },
      t,
    );

    const updated = await bookingRepo.getBookingById(id, t);
    emitAfterCommit(t, EVENTS.BOOKING_UPDATED, { ...bookingEventPayload(updated), previous_status: b.status, action, actor_id: actor?.id ?? null });
    // Slot berubah bila unit dilepas (status final) — termasuk selesai lebih cepat
    if (FINAL_STATUSES.includes(tr.to)) {
      emitAfterCommit(t, EVENTS.AVAILABILITY_CHANGED, availabilityPayload(updated));
    }
    return adminBooking(updated);
  });
}

// ── T-071 ──────────────────────────────────────────────────────────────────
export async function createManualBooking(input, actor) {
  const phone = normalizePhone(input.customer_phone);
  if (!phone) {
    throw AppError.unprocessable('Nomor WhatsApp tidak valid', [
      { field: 'body.customer_phone', message: 'Nomor WhatsApp tidak valid' },
    ]);
  }
  // Admin boleh mencatat pesanan yang jam ambilnya sudah lewat (mis. pelanggan datang langsung)
  const { model, start, end, price } = await prepareBooking({
    modelId: input.camera_model_id,
    qty24h: input.qty_24h,
    qty6h: input.qty_6h,
    startAt: input.start_at,
    allowPast: true,
  });

  if (input.camera_unit_id) {
    const unit = await catalogRepo.getUnit(input.camera_unit_id);
    if (!unit || unit.camera_model_id !== model.id) {
      throw AppError.unprocessable('Unit bukan milik model kamera ini', null, 'UNIT_MODEL_MISMATCH');
    }
  }

  const status = input.status ?? 'DIKONFIRMASI';
  const booking = await allocateAndCreate({
    modelId: model.id,
    unitId: input.camera_unit_id ?? null,
    startAt: start,
    endAt: end,
    actorId: actor.id,
    logNote: 'Booking manual',
    data: {
      qty_24h: input.qty_24h,
      qty_6h: input.qty_6h,
      price_24h_snapshot: price.price_24h_snapshot,
      price_6h_snapshot: price.price_6h_snapshot,
      total_price: price.total_price,
      customer_name: input.customer_name,
      customer_phone: phone,
      notes: input.notes ?? null,
      status,
      source: 'manual',
      // A-11: booking manual yang belum dibayar tetap punya batas bayar
      expires_at: status === 'MENUNGGU_PEMBAYARAN' ? computeExpiresAt(start) : null,
    },
  });
  return adminBooking(booking);
}

// ── T-072 ──────────────────────────────────────────────────────────────────
export async function createBlock(input, actor) {
  const start = toWib(input.start_at);
  const end = toWib(input.end_at);
  if (!end.isAfter(start)) throw AppError.unprocessable('Waktu selesai harus setelah waktu mulai', null, 'INVALID_RANGE');

  const unit = await catalogRepo.getUnit(input.camera_unit_id);
  if (!unit) throw AppError.notFound('Unit tidak ditemukan', 'UNIT_NOT_FOUND');

  const settings = await getSettings();
  const conflicts = await bookingRepo.findConflicts({
    unitId: unit.id,
    startAt: start,
    endAt: end,
    bufferMinutes: settings.buffer_minutes,
  });
  if (conflicts.length) {
    throw AppError.conflict(
      'Rentang blokir menabrak booking yang masih aktif. Pindahkan atau batalkan booking tersebut dulu.',
      { conflicts: conflicts.map((c) => ({ ...c, id: Number(c.id), start_at: iso(c.start_at), end_at: iso(c.end_at) })) },
      'BLOCK_CONFLICT',
    );
  }

  const booking = await allocateAndCreate({
    modelId: unit.camera_model_id,
    unitId: unit.id,
    startAt: start,
    endAt: end,
    prefix: 'BLK',
    actorId: actor.id,
    logNote: input.notes ? `Blokir: ${input.notes}`.slice(0, 255) : 'Blokir unit',
    data: {
      qty_24h: 0,
      qty_6h: 0,
      total_price: 0,
      notes: input.notes ?? null,
      status: 'BLOKIR',
      source: 'block',
    },
  });
  return adminBooking(booking);
}

// ── T-073 ──────────────────────────────────────────────────────────────────
export async function extendBooking(id, input, actor) {
  const settings = await getSettings();
  return withTransaction(async (t) => {
    const b = await bookingRepo.getBookingById(id, t, { forUpdate: true });
    if (!b) throw AppError.notFound('Booking tidak ditemukan', 'BOOKING_NOT_FOUND');
    if (!['MENUNGGU_PEMBAYARAN', 'DIKONFIRMASI', 'SEDANG_DISEWA'].includes(b.status)) {
      throw AppError.conflict('Hanya booking aktif yang bisa diperpanjang', null, 'INVALID_STATUS');
    }

    const oldEnd = toWib(b.end_at);
    const newEnd = input.end_at ? toWib(input.end_at) : oldEnd.add(input.extra_hours, 'hour');
    if (!newEnd.isAfter(oldEnd)) {
      throw AppError.unprocessable('Jam kembali baru harus setelah jam kembali sekarang', null, 'INVALID_END');
    }
    let e = minutesOfDay(newEnd);
    if (e === 0) e = 1440;
    if (e < settings.open_minutes || e > settings.close_minutes) {
      throw AppError.unprocessable(
        `Jam kembali harus di jam operasional ${settings.open_time}–${settings.close_time} WIB`,
        null,
        'RETURN_OUTSIDE_HOURS',
      );
    }

    await bookingRepo.lockUnit(b.camera_unit_id, t, { requireActive: false });
    const conflicts = await bookingRepo.findConflicts(
      { unitId: b.camera_unit_id, startAt: b.start_at, endAt: newEnd, bufferMinutes: settings.buffer_minutes, excludeId: b.id },
      t,
    );
    if (conflicts.length) {
      const c = conflicts[0];
      const units = await selectOne(
        "SELECT COUNT(*) AS n FROM camera_units WHERE camera_model_id = :modelId AND status = 'active'",
        { modelId: b.camera_model_id },
        t,
      );
      throw AppError.conflict(
        `Perpanjangan menabrak booking ${c.booking_code} (mulai ${toWib(c.start_at).format('DD/MM HH.mm')}) di unit yang sama.` +
          (Number(units.n) > 1 ? ' Coba pindahkan salah satu booking ke unit lain.' : ''),
        { conflicts: conflicts.map((x) => ({ ...x, id: Number(x.id), start_at: iso(x.start_at), end_at: iso(x.end_at) })) },
        'EXTEND_CONFLICT',
      );
    }

    await execute('UPDATE bookings SET end_at = :end WHERE id = :id', { id, end: toDbDateTime(newEnd) }, t);
    const hours = newEnd.diff(oldEnd, 'minute') / 60;
    await bookingRepo.insertStatusLog(
      {
        bookingId: id,
        fromStatus: b.status,
        toStatus: b.status,
        note: `Perpanjang ${hours} jam (kembali ${oldEnd.format('DD/MM HH:mm')} → ${newEnd.format('DD/MM HH:mm')})`,
        changedBy: actor.id,
      },
      t,
    );
    const updated = await bookingRepo.getBookingById(id, t);
    emitAfterCommit(t, EVENTS.BOOKING_UPDATED, { ...bookingEventPayload(updated), action: 'extend', actor_id: actor.id });
    emitAfterCommit(t, EVENTS.AVAILABILITY_CHANGED, availabilityPayload(updated));
    return adminBooking(updated);
  });
}

// ── T-074 ──────────────────────────────────────────────────────────────────
export async function moveBookingUnit(id, { camera_unit_id: targetId }, actor) {
  const settings = await getSettings();
  return withTransaction(async (t) => {
    const b = await bookingRepo.getBookingById(id, t, { forUpdate: true });
    if (!b) throw AppError.notFound('Booking tidak ditemukan', 'BOOKING_NOT_FOUND');
    if (!HOLDING_STATUSES.includes(b.status)) {
      throw AppError.conflict('Hanya booking aktif yang bisa dipindah unit', null, 'INVALID_STATUS');
    }
    if (b.camera_unit_id === targetId) throw AppError.unprocessable('Booking sudah di unit ini', null, 'SAME_UNIT');

    const target = await bookingRepo.lockUnit(targetId, t, { requireActive: false });
    if (!target) throw AppError.notFound('Unit tujuan tidak ditemukan', 'UNIT_NOT_FOUND');
    if (target.camera_model_id !== b.camera_model_id) {
      throw AppError.unprocessable('Unit tujuan harus dari model kamera yang sama', null, 'UNIT_MODEL_MISMATCH');
    }
    if (target.status !== 'active') {
      throw AppError.conflict(`Unit ${target.unit_code} sedang tidak aktif (${target.status})`, null, 'UNIT_INACTIVE');
    }

    const conflict = await bookingRepo.findConflict(
      { unitId: targetId, startAt: b.start_at, endAt: b.end_at, bufferMinutes: settings.buffer_minutes, excludeId: b.id },
      t,
    );
    if (conflict) {
      throw AppError.conflict(
        `Unit ${target.unit_code} sudah terpakai oleh ${conflict.booking_code} di jam tersebut`,
        { conflict: { ...conflict, id: Number(conflict.id), start_at: iso(conflict.start_at), end_at: iso(conflict.end_at) } },
        'MOVE_CONFLICT',
      );
    }

    await execute('UPDATE bookings SET camera_unit_id = :targetId WHERE id = :id', { id, targetId }, t);
    await bookingRepo.insertStatusLog(
      {
        bookingId: id,
        fromStatus: b.status,
        toStatus: b.status,
        note: `Pindah dari ${b.unit_code} ke ${target.unit_code}`,
        changedBy: actor.id,
      },
      t,
    );
    const updated = await bookingRepo.getBookingById(id, t);
    emitAfterCommit(t, EVENTS.BOOKING_UPDATED, { ...bookingEventPayload(updated), action: 'move_unit', previous_unit_id: b.camera_unit_id, actor_id: actor.id });
    emitAfterCommit(t, EVENTS.AVAILABILITY_CHANGED, availabilityPayload(updated));
    return adminBooking(updated);
  });
}

// ── T-075 ──────────────────────────────────────────────────────────────────
/** Data timeline per unit: resources (unit) + events (booking & blok jeda). */
export async function getSchedule({ from, to }) {
  const settings = await getSettings();
  const start = dateWib(from);
  const end = dateWib(to).add(1, 'day');
  const units = await select(
    `SELECT u.id, u.unit_code, u.color, u.status, u.camera_model_id, m.name AS model_name
     FROM camera_units u JOIN camera_models m ON m.id = u.camera_model_id
     WHERE u.status <> 'inactive' OR EXISTS (
       SELECT 1 FROM bookings b WHERE b.camera_unit_id = u.id AND b.start_at < :to AND b.end_at > :from)
     ORDER BY m.id, u.id`,
    { from: toDbDateTime(start), to: toDbDateTime(end) },
  );
  const rows = await select(
    `${bookingRepo.BOOKING_SELECT}
     WHERE b.start_at < :to AND DATE_ADD(b.end_at, INTERVAL :buffer MINUTE) > :from
       AND b.status NOT IN ('DITOLAK','DIBATALKAN','KEDALUWARSA')
     ORDER BY b.start_at`,
    { from: toDbDateTime(start), to: toDbDateTime(end), buffer: settings.buffer_minutes },
  );
  const now = nowWib();
  const events = [];
  for (const b of rows) {
    const a = adminBooking(b, now);
    events.push({
      id: `b-${a.id}`,
      kind: b.source === 'block' ? 'block' : 'booking',
      booking_id: a.id,
      resource_id: b.camera_unit_id,
      start: a.start_at,
      end: a.end_at,
      status: a.status,
      booking_code: a.booking_code,
      title: b.source === 'block' ? `Blokir${b.notes ? `: ${b.notes}` : ''}` : a.customer_name,
      is_late: a.is_late,
      is_unpaid_past_pickup: a.is_unpaid_past_pickup,
    });
    if (HOLDING_STATUSES.includes(b.status)) {
      events.push({
        id: `buf-${a.id}`,
        kind: 'buffer',
        booking_id: a.id,
        resource_id: b.camera_unit_id,
        start: a.end_at,
        end: formatIso(toWib(b.end_at).add(settings.buffer_minutes, 'minute')),
        title: 'Jeda',
      });
    }
  }
  return {
    from,
    to,
    open_time: settings.open_time,
    close_time: settings.close_time,
    buffer_minutes: settings.buffer_minutes,
    resources: units.map((u) => ({
      id: u.id,
      unit_code: u.unit_code,
      color: u.color,
      status: u.status,
      camera_model_id: u.camera_model_id,
      model_name: u.model_name,
    })),
    events,
  };
}

// ── T-070 ──────────────────────────────────────────────────────────────────
export async function getSummary() {
  const now = nowWib();
  const dayStart = now.startOf('day');
  const dayEnd = dayStart.add(1, 'day');
  const p = { now: toDbDateTime(now), dayStart: toDbDateTime(dayStart), dayEnd: toDbDateTime(dayEnd) };
  const NOT_BLOCK = "b.source <> 'block'";

  const [counts, pickups, returns, late, unpaidPast, newToday, availability] = await Promise.all([
    selectOne(
      `SELECT
         SUM(b.created_at >= :dayStart AND ${NOT_BLOCK}) AS new_today,
         SUM(b.status = 'MENUNGGU_PEMBAYARAN' AND (b.expires_at IS NULL OR b.expires_at > :now)) AS awaiting_payment,
         SUM(b.status = 'SEDANG_DISEWA') AS active_rentals
       FROM bookings b`,
      p,
    ),
    select(
      `${bookingRepo.BOOKING_SELECT} WHERE ${NOT_BLOCK} AND b.start_at >= :dayStart AND b.start_at < :dayEnd
         AND b.status IN ('MENUNGGU_PEMBAYARAN','DIKONFIRMASI','SEDANG_DISEWA','SELESAI') ORDER BY b.start_at`,
      p,
    ),
    select(
      `${bookingRepo.BOOKING_SELECT} WHERE ${NOT_BLOCK} AND b.end_at >= :dayStart AND b.end_at <= :dayEnd
         AND b.status IN ('DIKONFIRMASI','SEDANG_DISEWA','SELESAI') ORDER BY b.end_at`,
      p,
    ),
    select(`${bookingRepo.BOOKING_SELECT} WHERE b.status = 'SEDANG_DISEWA' AND b.end_at < :now ORDER BY b.end_at`, p),
    select(
      `${bookingRepo.BOOKING_SELECT} WHERE b.status = 'MENUNGGU_PEMBAYARAN' AND b.start_at < :now
         AND (b.expires_at IS NULL OR b.expires_at > :now) ORDER BY b.start_at`,
      p,
    ),
    select(`${bookingRepo.BOOKING_SELECT} WHERE ${NOT_BLOCK} AND b.created_at >= :dayStart ORDER BY b.created_at DESC LIMIT 10`, p),
    // Unit tersedia sekarang: aktif & tidak sedang ditahan booking di waktu ini (tanpa jeda)
    select(
      `SELECT u.id, u.unit_code, m.name AS model_name,
         EXISTS (SELECT 1 FROM bookings b WHERE b.camera_unit_id = u.id
                   AND ${bookingRepo.HOLDING_CONDITION}
                   AND (b.status = 'SEDANG_DISEWA' OR (b.start_at <= :now AND b.end_at > :now))) AS busy
       FROM camera_units u JOIN camera_models m ON m.id = u.camera_model_id
       WHERE u.status = 'active' ORDER BY m.id, u.id`,
      p,
    ),
  ]);

  // A-05: booking berikutnya pada unit yang terlambat kembali
  const lateWithNext = await Promise.all(
    late.map(async (b) => {
      const next = await selectOne(
        `SELECT b.id, b.booking_code, b.start_at, b.customer_name FROM bookings b
         WHERE b.camera_unit_id = :unitId AND b.id <> :id AND b.start_at >= :end
           AND b.status IN ('MENUNGGU_PEMBAYARAN','DIKONFIRMASI')
         ORDER BY b.start_at LIMIT 1`,
        { unitId: b.camera_unit_id, id: b.id, end: toDbDateTime(b.end_at) },
      );
      return {
        ...adminBooking(b, now),
        late_minutes: now.diff(toWib(b.end_at), 'minute'),
        next_booking: next ? { id: Number(next.id), booking_code: next.booking_code, start_at: iso(next.start_at), customer_name: next.customer_name } : null,
      };
    }),
  );

  const freeUnits = availability.filter((u) => !u.busy);
  return {
    generated_at: formatIso(now),
    counts: {
      new_today: Number(counts.new_today ?? 0),
      awaiting_payment: Number(counts.awaiting_payment ?? 0),
      active_rentals: Number(counts.active_rentals ?? 0),
      pickups_today: pickups.length,
      returns_today: returns.length,
      units_available_now: freeUnits.length,
      units_total: availability.length,
      late_returns: late.length,
      unpaid_past_pickup: unpaidPast.length,
    },
    pickups_today: pickups.map((b) => adminBooking(b, now)),
    returns_today: returns.map((b) => adminBooking(b, now)),
    late_returns: lateWithNext,
    unpaid_past_pickup: unpaidPast.map((b) => adminBooking(b, now)),
    new_today: newToday.map((b) => adminBooking(b, now)),
    units_available_now: freeUnits.map((u) => ({ id: u.id, unit_code: u.unit_code, model_name: u.model_name })),
  };
}
