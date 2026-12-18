/**
 * T-123 — Tabel contoh bentrok PRD (1 unit Fujifilm X-A3) terhadap DB test.
 */
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { book, resetState, MODEL, UNIT } from '../helpers.js';
import { findConflict } from '../../src/repositories/booking.repo.js';
import { toWib } from '../../src/utils/time.js';
import { sequelize } from '../../src/db/index.js';

const DAY1 = '2027-02-01';
const DAY2 = '2027-02-02';

beforeEach(resetState);
afterAll(() => sequelize.close());

describe('PRD: aturan anti double booking (jeda 1 jam)', () => {
  it('lama 08.00–14.00, baru 14.30–20.30 -> ditolak (belum lewat jeda)', async () => {
    expect((await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${DAY1}T08:00` })).status).toBe(201);
    const res = await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${DAY1}T14:30` });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SLOT_UNAVAILABLE');
  });

  it('lama 08.00–14.00, baru 15.00–21.00 -> diterima', async () => {
    await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${DAY1}T08:00` });
    const res = await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${DAY1}T15:00` });
    expect(res.status).toBe(201);
    expect(res.body.booking.end_at).toBe(`${DAY1}T21:00:00+07:00`);
  });

  it('lama 08.00–14.00, baru 06.00–07.30 -> ditolak (harus selesai <= 07.00)', async () => {
    await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${DAY1}T08:00` });
    // Durasi 1,5 jam tidak bisa dibuat dari paket -> uji langsung query bentrok R6
    const conflict = await findConflict({
      unitId: UNIT.XA3,
      startAt: toWib(`${DAY1}T06:00`),
      endAt: toWib(`${DAY1}T07:30`),
      bufferMinutes: 60,
    });
    expect(conflict).not.toBeNull();
    const ok = await findConflict({
      unitId: UNIT.XA3,
      startAt: toWib(`${DAY1}T06:00`),
      endAt: toWib(`${DAY1}T07:00`),
      bufferMinutes: 60,
    });
    expect(ok).toBeNull();
  });

  it('lama 08.00 (hari 1)–08.00 (hari 2), baru 10.00–16.00 hari 2 -> diterima', async () => {
    expect((await book({ camera_model_id: MODEL.XA3, qty_24h: 1, start_at: `${DAY1}T08:00` })).status).toBe(201);
    const res = await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${DAY2}T10:00` });
    expect(res.status).toBe(201);
  });

  it('lama 08.00 (hari 1)–14.00 (hari 2) 24+6 jam, baru 14.00 hari 2 -> ditolak, paling cepat 15.00', async () => {
    const first = await book({ camera_model_id: MODEL.XA3, qty_24h: 1, qty_6h: 1, start_at: `${DAY1}T08:00` });
    expect(first.body.booking.end_at).toBe(`${DAY2}T14:00:00+07:00`);
    const rejected = await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${DAY2}T14:00` });
    expect(rejected.status).toBe(409);
    expect(rejected.body.error.details.suggested_slots[0].start_at).toBe(`${DAY2}T15:00:00+07:00`);
    expect((await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${DAY2}T15:00` })).status).toBe(201);
  });

  it('jeda bisa diubah owner (settings buffer_minutes)', async () => {
    const { saveSettings } = await import('../../src/services/settings.service.js');
    await saveSettings({ buffer_minutes: 0 });
    await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${DAY1}T08:00` });
    expect((await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${DAY1}T14:00` })).status).toBe(201);
  });

  it('booking yang sudah ditolak/dibatalkan tidak menahan unit', async () => {
    const { execute } = await import('../../src/db/index.js');
    const first = await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${DAY1}T08:00` });
    await execute("UPDATE bookings SET status = 'DITOLAK' WHERE booking_code = :c", { c: first.body.booking.booking_code });
    expect((await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${DAY1}T08:00` })).status).toBe(201);
  });
});
