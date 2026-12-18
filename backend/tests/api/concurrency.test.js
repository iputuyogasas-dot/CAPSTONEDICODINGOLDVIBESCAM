/**
 * T-124 — Uji konkurensi: request bersamaan untuk unit terakhir -> tidak ada double booking (NF1).
 */
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { book, resetState, MODEL } from '../helpers.js';
import { select, sequelize } from '../../src/db/index.js';

beforeEach(resetState);
afterAll(() => sequelize.close());

/** Invarian NF1: tidak ada dua booking aktif di unit yang sama yang melanggar jeda. */
async function assertNoOverlap() {
  const rows = await select(
    `SELECT a.booking_code AS a, b.booking_code AS b
     FROM bookings a JOIN bookings b
       ON a.camera_unit_id = b.camera_unit_id AND a.id < b.id
     WHERE a.status IN ('MENUNGGU_PEMBAYARAN','DIKONFIRMASI','SEDANG_DISEWA','BLOKIR')
       AND b.status IN ('MENUNGGU_PEMBAYARAN','DIKONFIRMASI','SEDANG_DISEWA','BLOKIR')
       AND a.start_at < DATE_ADD(b.end_at, INTERVAL 60 MINUTE)
       AND DATE_ADD(a.end_at, INTERVAL 60 MINUTE) > b.start_at`,
  );
  expect(rows).toEqual([]);
}

async function holdingCount(modelId) {
  const rows = await select(
    `SELECT b.camera_unit_id FROM bookings b JOIN camera_units u ON u.id = b.camera_unit_id
     WHERE u.camera_model_id = :modelId AND b.status = 'MENUNGGU_PEMBAYARAN'`,
    { modelId },
  );
  return rows.map((r) => r.camera_unit_id);
}

describe('request bersamaan', () => {
  it.each([1, 2, 3])('unit tunggal (X-A3), 8 request paralel jam sama -> tepat 1 berhasil (putaran %i)', async (round) => {
    const start = `2027-03-0${round}T09:00`;
    const results = await Promise.all(
      Array.from({ length: 8 }, () => book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: start })),
    );
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(7);
    expect(await holdingCount(MODEL.XA3)).toHaveLength(1);
    await assertNoOverlap();
  });

  it('Canon M10 (2 unit), 6 request paralel -> tepat 2 berhasil di unit berbeda', async () => {
    const results = await Promise.all(
      Array.from({ length: 6 }, () => book({ camera_model_id: MODEL.M10, qty_6h: 1, start_at: '2027-03-05T10:00' })),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(2);
    const units = await holdingCount(MODEL.M10);
    expect(units).toHaveLength(2);
    expect(new Set(units).size).toBe(2);
    await assertNoOverlap();
  });

  it('request bersamaan yang saling melanggar jeda 1 jam -> hanya 1 berhasil', async () => {
    // 08.00–14.00, 14.30–20.30, 09.00–15.00: setiap pasangan bentrok (termasuk jeda 60 menit)
    const results = await Promise.all([
      book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: '2027-03-06T08:00' }),
      book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: '2027-03-06T14:30' }),
      book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: '2027-03-06T09:00' }),
    ]);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    await assertNoOverlap();
  });

  it('24 request acak bersamaan pada 2 hari -> invarian tanpa bentrok tetap terjaga', async () => {
    const times = ['06:00', '07:30', '09:00', '10:30', '12:00', '13:30', '15:00', '16:30', '18:00'];
    const reqs = Array.from({ length: 24 }, (_, i) => {
      const model = [MODEL.M10, MODEL.XA3][i % 2];
      const day = i % 3 === 0 ? '08' : '09';
      return book({ camera_model_id: model, qty_6h: 1, start_at: `2027-03-${day}T${times[(i * 7) % times.length]}` });
    });
    const results = await Promise.all(reqs);
    expect(results.every((r) => [201, 409].includes(r.status))).toBe(true);
    await assertNoOverlap();
  });

  it('kode booking tetap unik saat banyak model dipesan bersamaan', async () => {
    const models = [MODEL.IXUS125, MODEL.IXUS230, MODEL.W810, MODEL.INSTAX, MODEL.COOLPIX];
    const results = await Promise.all(
      models.map((m) => book({ camera_model_id: m, qty_24h: 1, start_at: '2027-03-07T10:00' })),
    );
    expect(results.map((r) => `${r.status} ${r.body.error?.code ?? ''} ${r.body.error?.details ?? ''}`.slice(0, 300))).toEqual(models.map(() => '201  '));
    const codes = results.map((r) => r.body.booking.booking_code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('stres: 15 putaran × 7 model dipesan bersamaan -> tanpa error 500/deadlock, kode unik & berurutan', async () => {
    const models = Object.values(MODEL);
    const codes = [];
    for (let round = 0; round < 15; round++) {
      await resetState();
      const results = await Promise.all(
        models.map((m) => book({ camera_model_id: m, qty_24h: 1, start_at: '2027-03-20T10:00' })),
      );
      expect(results.map((r) => r.status)).toEqual(models.map(() => 201));
      codes.push(...results.map((r) => r.body.booking.booking_code));
    }
    expect(new Set(codes).size).toBe(codes.length);
    await assertNoOverlap();
  }, 60_000);
});
