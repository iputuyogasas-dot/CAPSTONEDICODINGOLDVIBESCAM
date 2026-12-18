/**
 * T-125 — Skenario customer PRD bagian 15 + katalog, slot, cek status, rekomendasi.
 */
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { api, book, resetState, MODEL } from '../helpers.js';
import { sequelize } from '../../src/db/index.js';
import { saveSettings } from '../../src/services/settings.service.js';

const D = '2027-04-01';

beforeEach(resetState);
afterAll(() => sequelize.close());

describe('PRD 15 — skenario pemesanan', () => {
  it('X-A3 paket 6 jam 08.00 hari kosong -> berhasil, kembali 14.00, MENUNGGU_PEMBAYARAN', async () => {
    const res = await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` });
    expect(res.status).toBe(201);
    const b = res.body.booking;
    expect(b.status).toBe('MENUNGGU_PEMBAYARAN');
    expect(b.end_at).toBe(`${D}T14:00:00+07:00`);
    expect(b.expires_at).toBe(`${D}T23:59:59+07:00`);
    expect(b.booking_code).toMatch(/^OVC-\d{8}-\d{4}$/);
    expect(b.deposit_reminder).toMatch(/jaminan/i);
    expect(b.payment_instructions).toBeTruthy();
  });

  it('X-A3 14.30 hari yang sama -> ditolak, sistem menyarankan 15.00', async () => {
    await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` });
    const res = await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T14:30` });
    expect(res.status).toBe(409);
    expect(res.body.error.details.suggested_slots.map((s) => s.time)).toContain('15:00');
    expect(res.body.error.details.alternative_models.map((m) => m.camera_model_id)).toContain(MODEL.M10);
  });

  it('paket 6 jam mulai 19.00 (kembali 01.00) -> ditolak', async () => {
    const res = await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T19:00` });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('RETURN_OUTSIDE_HOURS');
  });

  it('paket 24 jam mulai 05.00 -> ditolak', async () => {
    const res = await book({ camera_model_id: MODEL.IXUS125, qty_24h: 1, start_at: `${D}T05:00` });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('PICKUP_OUTSIDE_HOURS');
  });

  it('Canon M10: 2 customer jam sama dapat unit berbeda, customer ke-3 ditolak', async () => {
    const a = await book({ camera_model_id: MODEL.M10, qty_6h: 1, start_at: `${D}T09:00` });
    const b = await book({ camera_model_id: MODEL.M10, qty_6h: 1, start_at: `${D}T09:00` });
    const c = await book({ camera_model_id: MODEL.M10, qty_6h: 1, start_at: `${D}T09:00` });
    expect([a.status, b.status, c.status]).toEqual([201, 201, 409]);
    const { select } = await import('../../src/db/index.js');
    const units = await select('SELECT DISTINCT camera_unit_id FROM bookings');
    expect(units).toHaveLength(2);
  });

  it('Canon M10 24 + 6 jam mulai 08.00 -> kembali 14.00 besok, total Rp140.000', async () => {
    const res = await book({ camera_model_id: MODEL.M10, qty_24h: 1, qty_6h: 1, start_at: `${D}T08:00` });
    expect(res.status).toBe(201);
    expect(res.body.booking.end_at).toBe('2027-04-02T14:00:00+07:00');
    expect(res.body.booking.total_price).toBe(140000);
  });

  it('IXUS 125 HS 2 × 24 jam -> total Rp90.000', async () => {
    const res = await book({ camera_model_id: MODEL.IXUS125, qty_24h: 2, start_at: `${D}T08:00` });
    expect(res.body.booking.total_price).toBe(90000);
  });

  it('paket 6 jam untuk IXUS 125 HS -> API menolak', async () => {
    const res = await book({ camera_model_id: MODEL.IXUS125, qty_6h: 1, start_at: `${D}T08:00` });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('PACKAGE_6H_UNAVAILABLE');
  });

  it('jam ambil yang sudah lewat ditolak', async () => {
    const res = await book({ camera_model_id: MODEL.IXUS125, qty_24h: 1, start_at: '2020-01-01T08:00' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('PICKUP_IN_PAST');
  });

  it('nomor WA tidak valid & nama kosong ditolak', async () => {
    const res = await api()
      .post('/api/bookings')
      .send({ camera_model_id: MODEL.IXUS125, qty_24h: 1, start_at: `${D}T08:00`, customer_name: '', customer_phone: '123' });
    expect(res.status).toBe(422);
  });

  it('M10 2 × 6 jam menampilkan saran paket 24 jam lebih hemat', async () => {
    const res = await book({ camera_model_id: MODEL.M10, qty_6h: 2, start_at: `${D}T08:00` });
    expect(res.body.booking.cheaper_alternative).toMatchObject({ qty_24h: 1, total_price: 90000 });
  });

  it('batas booking belum dibayar per nomor WA (maks 3)', async () => {
    const phone = '081299990001';
    for (let i = 0; i < 3; i++) {
      const r = await book({ camera_model_id: MODEL.COOLPIX, qty_24h: 1, start_at: `2027-04-1${i * 2}T10:00` }, { phone });
      expect(r.status).toBe(201);
    }
    const res = await book({ camera_model_id: MODEL.COOLPIX, qty_24h: 1, start_at: '2027-04-20T10:00' }, { phone });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('UNPAID_LIMIT');
    // format nomor berbeda tetap dihitung nomor yang sama
    await saveSettings({ max_unpaid_per_phone: 3 });
    const res2 = await book({ camera_model_id: MODEL.COOLPIX, qty_24h: 1, start_at: '2027-04-22T10:00' }, { phone: '+62 812 9999 0001' });
    expect(res2.status).toBe(429);
  });
});

describe('katalog & slot', () => {
  it('katalog berisi 7 model dari DB, paket 6 jam hanya M10 & X-A3', async () => {
    const res = await api().get('/api/cameras');
    expect(res.body.items).toHaveLength(7);
    const with6 = res.body.items.filter((i) => i.packages.some((p) => p.code === '6h')).map((i) => i.id);
    expect(with6.sort()).toEqual([MODEL.M10, MODEL.XA3]);
  });

  it('filter paket 6 jam + jadwal hanya menampilkan kamera kosong', async () => {
    await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` });
    const res = await api().get('/api/cameras').query({ qty_6h: 1, start_at: `${D}T09:00` });
    expect(res.body.items.map((i) => i.id)).toEqual([MODEL.M10]);
  });

  it('filter harga & pencarian', async () => {
    expect((await api().get('/api/cameras').query({ max_price: 45000 })).body.items.every((i) => Math.min(...i.packages.map((p) => p.price)) <= 45000)).toBe(true);
    expect((await api().get('/api/cameras').query({ q: 'canon' })).body.items).toHaveLength(3);
  });

  it('detail kamera menyembunyikan unit/warna (F1.5)', async () => {
    const res = await api().get(`/api/cameras/${MODEL.M10}`);
    expect(res.body.total_units).toBe(2);
    expect(JSON.stringify(res.body)).not.toMatch(/PUTIH|HITAM/);
  });

  it('slot: jeda & jam operasional tercermin', async () => {
    await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` });
    const res = await api().get(`/api/cameras/${MODEL.XA3}/slots`).query({ date: D, qty_6h: 1 });
    const slot = (t) => res.body.slots.find((s) => s.time === t);
    expect(slot('14:30').reason).toBe('booked');
    expect(slot('15:00').available).toBe(true);
    expect(slot('18:00').available).toBe(true);
    expect(slot('18:30').reason).toBe('outside_hours');
  });
});

describe('cek status (M5)', () => {
  it('kode + 4 digit WA benar -> status; salah -> 404 seragam', async () => {
    const r = await book({ camera_model_id: MODEL.W810, qty_24h: 1, start_at: `${D}T10:00` }, { phone: '081234561234' });
    const code = r.body.booking.booking_code;
    const ok = await api().get('/api/bookings/track').query({ code, phone_last4: '1234' });
    expect(ok.status).toBe(200);
    expect(ok.body.booking.status).toBe('MENUNGGU_PEMBAYARAN');
    expect(ok.body.booking.customer_phone_masked).toBe('0812****1234');
    expect(JSON.stringify(ok.body)).not.toContain('6281234561234');

    const wrong = await api().get('/api/bookings/track').query({ code, phone_last4: '9999' });
    const missing = await api().get('/api/bookings/track').query({ code: 'OVC-20990101-0001', phone_last4: '1234' });
    expect(wrong.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(wrong.body).toEqual(missing.body);
  });
});

describe('rekomendasi (M4)', () => {
  it('"foto instan" budget 50rb -> Instax Mini Evo peringkat atas (PRD 15)', async () => {
    const res = await api()
      .post('/api/recommendations')
      .send({ purpose: 'foto-instan', budget: 50000, duration: { qty_24h: 1, qty_6h: 0 } });
    expect(res.status).toBe(200);
    expect(res.body.results[0].name).toBe('Fujifilm Instax Mini Evo');
    expect(res.body.results[0].reasons.length).toBeGreaterThan(0);
  });

  it('tidak pernah merekomendasikan kamera yang tidak tersedia / tanpa paket diminta', async () => {
    await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` });
    const res = await api()
      .post('/api/recommendations')
      .send({ purpose: 'wisuda', budget: 100000, duration: { qty_24h: 0, qty_6h: 1 }, start_at: `${D}T09:00` });
    const ids = res.body.results.map((r) => r.camera_model_id);
    expect(ids).toEqual([MODEL.M10]);
  });

  it('tidak ada hasil -> saran (naikkan budget / ganti paket)', async () => {
    const res = await api()
      .post('/api/recommendations')
      .send({ purpose: 'wisuda', budget: 20000, duration: { qty_24h: 1, qty_6h: 0 } });
    expect(res.body.results).toHaveLength(0);
    expect(res.body.suggestions.some((s) => s.type === 'budget')).toBe(true);
  });
});
