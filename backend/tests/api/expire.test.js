/**
 * T-127 — Kedaluwarsa & batas 23.59 WIB (F2.10) + deteksi terlambat (T-104).
 * Waktu "sekarang" dipalsukan lewat setNowForTesting.
 */
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { asRole, book, resetState, MODEL } from '../helpers.js';
import { sequelize, selectOne, execute } from '../../src/db/index.js';
import { setNowForTesting } from '../../src/utils/time.js';
import { runExpireJob, runLateJob } from '../../src/jobs/index.js';
import { bus, EVENTS } from '../../src/realtime/bus.js';

const D = '2027-06-10';

beforeEach(resetState);
afterAll(async () => {
  setNowForTesting(null);
  await sequelize.close();
});

const statusOf = async (code) => (await selectOne('SELECT status FROM bookings WHERE booking_code = :code', { code })).status;

describe('booking belum dibayar', () => {
  it('lewat jam ambil tapi belum 23.59 -> tetap MENUNGGU_PEMBAYARAN & muncul di peringatan dashboard', async () => {
    setNowForTesting(`${D}T07:00`);
    const code = (await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` })).body.booking.booking_code;

    setNowForTesting(`${D}T12:00`);
    await runExpireJob();
    expect(await statusOf(code)).toBe('MENUNGGU_PEMBAYARAN');

    const staff = await asRole('staff');
    const summary = (await staff.get('/api/admin/dashboard/summary')).body;
    expect(summary.unpaid_past_pickup.map((b) => b.booking_code)).toContain(code);

    setNowForTesting(`${D}T23:59:00`);
    await runExpireJob();
    expect(await statusOf(code)).toBe('MENUNGGU_PEMBAYARAN');
  });

  it('lewat 23.59 WIB hari H -> KEDALUWARSA (oleh sistem) dan slot tersedia lagi', async () => {
    setNowForTesting(`${D}T07:00`);
    const code = (await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T15:00` })).body.booking.booking_code;

    const events = [];
    const onUpd = (p) => events.push(p);
    bus.on(EVENTS.BOOKING_UPDATED, onUpd);

    setNowForTesting('2027-06-11T00:00:00');
    const r = await runExpireJob();
    bus.off(EVENTS.BOOKING_UPDATED, onUpd);

    expect(r.expired).toBe(1);
    expect(await statusOf(code)).toBe('KEDALUWARSA');
    expect(events.some((e) => e.booking_code === code && e.status === 'KEDALUWARSA')).toBe(true);
    const log = await selectOne(
      `SELECT l.changed_by FROM booking_status_logs l JOIN bookings b ON b.id = l.booking_id
       WHERE b.booking_code = :code AND l.to_status = 'KEDALUWARSA'`,
      { code },
    );
    expect(log.changed_by).toBeNull();

    // Slot dilepas: hari berikutnya pada jam yang sama bisa dipesan (dan job idempoten)
    expect((await runExpireJob()).expired).toBe(0);
  });

  it('A-02: sebelum cron jalan, booking kedaluwarsa sudah tidak menahan slot', async () => {
    setNowForTesting(`${D}T07:00`);
    await book({ camera_model_id: MODEL.XA3, qty_24h: 1, start_at: `${D}T22:00` }); // menahan s.d. 11 Jun 22.00
    setNowForTesting('2027-06-11T00:01:00'); // kedaluwarsa, cron belum jalan
    const res = await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: '2027-06-11T08:00' });
    expect(res.status).toBe(201);
  });

  it('booking yang dikonfirmasi tidak ikut kedaluwarsa', async () => {
    setNowForTesting(`${D}T07:00`);
    const code = (await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` })).body.booking.booking_code;
    const staff = await asRole('staff');
    const id = (await selectOne('SELECT id FROM bookings WHERE booking_code = :code', { code })).id;
    await staff.patch(`/api/admin/bookings/${id}/status`).send({ action: 'confirm' });
    setNowForTesting('2027-06-11T01:00');
    await runExpireJob();
    expect(await statusOf(code)).toBe('DIKONFIRMASI');
  });
});

describe('terlambat kembali (T-104)', () => {
  it('ditandai sekali; setelah diperpanjang lalu telat lagi, ditandai lagi', async () => {
    setNowForTesting(`${D}T07:00`);
    const code = (await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` })).body.booking.booking_code;
    await execute(
      "UPDATE bookings SET status = 'SEDANG_DISEWA', deposit_type = 'ktp', picked_up_at = '2027-06-10 08:00:00' WHERE booking_code = :code",
      { code },
    );
    const late = [];
    const onLate = (p) => late.push(p);
    bus.on(EVENTS.BOOKING_LATE, onLate);

    setNowForTesting(`${D}T14:10`);
    expect((await runLateJob()).late).toBe(1);
    expect((await runLateJob()).late).toBe(0); // tidak dobel

    const staff = await asRole('staff');
    const summary = (await staff.get('/api/admin/dashboard/summary')).body;
    expect(summary.late_returns.map((b) => b.booking_code)).toContain(code);

    const id = (await selectOne('SELECT id FROM bookings WHERE booking_code = :code', { code })).id;
    await staff.patch(`/api/admin/bookings/${id}/extend`).send({ extra_hours: 1 });
    setNowForTesting(`${D}T15:10`);
    expect((await runLateJob()).late).toBe(1);

    bus.off(EVENTS.BOOKING_LATE, onLate);
    expect(late).toHaveLength(2);
    expect(late[0].late_minutes).toBe(10);
  });
});
