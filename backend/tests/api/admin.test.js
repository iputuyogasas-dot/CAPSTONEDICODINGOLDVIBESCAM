/**
 * T-126 — Skenario dashboard (PRD 15 + kriteria M3).
 */
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { api, asRole, book, resetState, MODEL, UNIT } from '../helpers.js';
import { sequelize, selectOne } from '../../src/db/index.js';

const D = '2027-05-03';

beforeEach(resetState);
afterAll(() => sequelize.close());

async function bookingId(code) {
  return Number((await selectOne('SELECT id FROM bookings WHERE booking_code = :code', { code })).id);
}

describe('autentikasi & hak akses (PRD 5.1)', () => {
  it('endpoint dashboard tanpa token -> 401', async () => {
    for (const url of ['/api/admin/bookings', '/api/admin/dashboard/summary', '/api/admin/schedule?from=2027-05-01&to=2027-05-02']) {
      expect((await api().get(url)).status).toBe(401);
    }
  });

  it('token palsu -> 401', async () => {
    expect((await api().get('/api/admin/bookings').set('Authorization', 'Bearer palsu')).status).toBe(401);
  });

  it('login salah -> 401 dengan pesan umum', async () => {
    const res = await api().post('/api/auth/login').send({ email: 'owner@oldvibescam.test', password: 'salah' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('karyawan membuka kelola harga/kamera/unit/pengaturan/akun -> 403', async () => {
    const staff = await asRole('staff');
    expect((await staff.put(`/api/admin/cameras/${MODEL.W810}/packages`).send({ packages: [{ code: '24h', price: 1 }] })).status).toBe(403);
    expect((await staff.get('/api/admin/cameras')).status).toBe(403);
    expect((await staff.get('/api/admin/units')).status).toBe(403);
    expect((await staff.get('/api/admin/settings')).status).toBe(403);
    expect((await staff.get('/api/admin/users')).status).toBe(403);
  });

  it('karyawan boleh melihat & memproses booking', async () => {
    const staff = await asRole('staff');
    expect((await staff.get('/api/admin/bookings')).status).toBe(200);
    expect((await staff.get('/api/admin/dashboard/summary')).status).toBe(200);
  });

  it('akun yang dinonaktifkan langsung tidak bisa memakai token lamanya', async () => {
    const owner = await asRole('owner');
    const staff = await asRole('staff');
    const users = (await owner.get('/api/admin/users')).body.items;
    const staffUser = users.find((u) => u.role === 'staff');
    expect((await owner.patch(`/api/admin/users/${staffUser.id}`).send({ is_active: false })).status).toBe(200);
    expect((await staff.get('/api/admin/bookings')).status).toBe(401);
    const login = await api().post('/api/auth/login').send({ email: 'karyawan@oldvibescam.test', password: 'karyawan12345' });
    expect(login.status).toBe(401);
  });
});

describe('ubah status (F3.4, F3.5, F3.12)', () => {
  it('alur lengkap + log siapa yang mengubah', async () => {
    const staff = await asRole('staff');
    const code = (await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` })).body.booking.booking_code;
    const id = await bookingId(code);

    expect((await staff.patch(`/api/admin/bookings/${id}/status`).send({ action: 'pickup', deposit_type: 'ktp' })).status).toBe(409);
    expect((await staff.patch(`/api/admin/bookings/${id}/status`).send({ action: 'confirm' })).body.booking.status).toBe('DIKONFIRMASI');
    expect((await staff.patch(`/api/admin/bookings/${id}/status`).send({ action: 'pickup' })).status).toBe(422);
    const picked = await staff.patch(`/api/admin/bookings/${id}/status`).send({ action: 'pickup', deposit_type: 'kartu_pelajar' });
    expect(picked.body.booking).toMatchObject({ status: 'SEDANG_DISEWA', deposit_type: 'kartu_pelajar' });
    expect(picked.body.booking.picked_up_at).toBeTruthy();
    const done = await staff.patch(`/api/admin/bookings/${id}/status`).send({ action: 'complete' });
    expect(done.body.booking.status).toBe('SELESAI');
    expect(done.body.booking.returned_at).toBeTruthy();
    expect((await staff.patch(`/api/admin/bookings/${id}/status`).send({ action: 'cancel' })).status).toBe(409);

    const detail = await staff.get(`/api/admin/bookings/${id}`);
    const logs = detail.body.logs.map((l) => `${l.from_status ?? '-'}>${l.to_status}:${l.changed_by_name}`);
    expect(logs).toEqual([
      '->MENUNGGU_PEMBAYARAN:Customer (website)',
      'MENUNGGU_PEMBAYARAN>DIKONFIRMASI:Karyawan Oldvibescam',
      'DIKONFIRMASI>SEDANG_DISEWA:Karyawan Oldvibescam',
      'SEDANG_DISEWA>SELESAI:Karyawan Oldvibescam',
    ]);
  });

  it('tolak melepas slot', async () => {
    const staff = await asRole('staff');
    const code = (await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` })).body.booking.booking_code;
    await staff.patch(`/api/admin/bookings/${await bookingId(code)}/status`).send({ action: 'reject' });
    expect((await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` })).status).toBe(201);
  });
});

describe('pindah unit & perpanjang (F3.13, PRD 15)', () => {
  it('pindah booking M10 dari putih ke hitam yang sedang terpakai -> ditolak', async () => {
    const owner = await asRole('owner');
    const a = (await book({ camera_model_id: MODEL.M10, qty_6h: 1, start_at: `${D}T09:00` })).body.booking.booking_code;
    await book({ camera_model_id: MODEL.M10, qty_6h: 1, start_at: `${D}T09:00` });
    const res = await owner.patch(`/api/admin/bookings/${await bookingId(a)}/unit`).send({ camera_unit_id: UNIT.M10_HITAM });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('MOVE_CONFLICT');
  });

  it('pindah ke unit kosong berhasil & tercatat di log', async () => {
    const owner = await asRole('owner');
    const a = (await book({ camera_model_id: MODEL.M10, qty_6h: 1, start_at: `${D}T09:00` })).body.booking.booking_code;
    const id = await bookingId(a);
    const res = await owner.patch(`/api/admin/bookings/${id}/unit`).send({ camera_unit_id: UNIT.M10_HITAM });
    expect(res.status).toBe(200);
    expect(res.body.booking.unit_code).toBe('M10-HITAM');
    const logs = (await owner.get(`/api/admin/bookings/${id}`)).body.logs;
    expect(logs.at(-1).note).toBe('Pindah dari M10-PUTIH ke M10-HITAM');
  });

  it('pindah ke unit model lain -> 422', async () => {
    const owner = await asRole('owner');
    const a = (await book({ camera_model_id: MODEL.M10, qty_6h: 1, start_at: `${D}T09:00` })).body.booking.booking_code;
    expect((await owner.patch(`/api/admin/bookings/${await bookingId(a)}/unit`).send({ camera_unit_id: UNIT.XA3 })).status).toBe(422);
  });

  it('perpanjangan yang menabrak booking berikutnya -> ditolak dengan peringatan', async () => {
    const staff = await asRole('staff');
    const a = (await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` })).body.booking.booking_code;
    const b = (await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T15:00` })).body.booking.booking_code;
    const res = await staff.patch(`/api/admin/bookings/${await bookingId(a)}/extend`).send({ extra_hours: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EXTEND_CONFLICT');
    expect(res.body.error.message).toContain(b);
  });

  it('perpanjangan yang aman berhasil tanpa mengubah harga (tanpa denda)', async () => {
    const staff = await asRole('staff');
    const a = (await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` })).body.booking;
    const res = await staff.patch(`/api/admin/bookings/${await bookingId(a.booking_code)}/extend`).send({ extra_hours: 2 });
    expect(res.status).toBe(200);
    expect(res.body.booking.end_at).toBe(`${D}T16:00:00+07:00`);
    expect(res.body.booking.total_price).toBe(a.total_price);
  });

  it('perpanjangan melewati jam tutup -> ditolak', async () => {
    const staff = await asRole('staff');
    const a = (await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T17:00` })).body.booking.booking_code;
    const res = await staff.patch(`/api/admin/bookings/${await bookingId(a)}/extend`).send({ extra_hours: 2 });
    expect(res.status).toBe(422);
  });
});

describe('booking manual & blokir (F3.8, F3.11)', () => {
  it('booking manual memakai aturan bentrok yang sama', async () => {
    const staff = await asRole('staff');
    await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` });
    const body = { camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T10:00`, customer_name: 'WA Dummy', customer_phone: '081211112222' };
    const res = await staff.post('/api/admin/bookings').send(body);
    expect(res.status).toBe(409);
    const ok = await staff.post('/api/admin/bookings').send({ ...body, start_at: `${D}T15:00` });
    expect(ok.status).toBe(201);
    expect(ok.body.booking).toMatchObject({ source: 'manual', status: 'DIKONFIRMASI', created_by_name: 'Karyawan Oldvibescam' });
  });

  it('blokir unit mencegah pemesanan dan bisa dihapus', async () => {
    const staff = await asRole('staff');
    const blk = await staff
      .post('/api/admin/bookings')
      .send({ type: 'block', camera_unit_id: UNIT.IXUS230, start_at: `${D}T06:00`, end_at: `${D}T23:00`, notes: 'Servis' });
    expect(blk.status).toBe(201);
    expect(blk.body.booking.booking_code).toMatch(/^BLK-/);
    expect((await book({ camera_model_id: MODEL.IXUS230, qty_24h: 1, start_at: `${D}T10:00` })).status).toBe(409);
    expect((await staff.patch(`/api/admin/bookings/${blk.body.booking.id}/status`).send({ action: 'cancel' })).status).toBe(200);
    expect((await book({ camera_model_id: MODEL.IXUS230, qty_24h: 1, start_at: `${D}T10:00` })).status).toBe(201);
  });

  it('blokir yang menabrak booking aktif -> ditolak dengan daftar bentrok', async () => {
    const staff = await asRole('staff');
    await book({ camera_model_id: MODEL.IXUS230, qty_24h: 1, start_at: `${D}T10:00` });
    const res = await staff
      .post('/api/admin/bookings')
      .send({ type: 'block', camera_unit_id: UNIT.IXUS230, start_at: `${D}T12:00`, end_at: `${D}T18:00` });
    expect(res.status).toBe(409);
    expect(res.body.error.details.conflicts).toHaveLength(1);
  });

  it('unit servis (maintenance) tidak dipilih sistem', async () => {
    const owner = await asRole('owner');
    await owner.patch(`/api/admin/units/${UNIT.M10_PUTIH}`).send({ status: 'maintenance' });
    const a = await book({ camera_model_id: MODEL.M10, qty_6h: 1, start_at: `${D}T09:00` });
    const b = await book({ camera_model_id: MODEL.M10, qty_6h: 1, start_at: `${D}T09:00` });
    expect(a.status).toBe(201);
    expect(b.status).toBe(409);
  });
});

describe('kelola katalog (owner)', () => {
  it('ubah harga tidak mengubah total booking lama (snapshot)', async () => {
    const owner = await asRole('owner');
    const old = (await book({ camera_model_id: MODEL.W810, qty_24h: 1, start_at: `${D}T10:00` })).body.booking;
    await owner.put(`/api/admin/cameras/${MODEL.W810}/packages`).send({ packages: [{ code: '24h', price: 55000 }] });
    const fresh = (await book({ camera_model_id: MODEL.W810, qty_24h: 1, start_at: '2027-05-10T10:00' })).body.booking;
    expect(fresh.total_price).toBe(55000);
    const id = await bookingId(old.booking_code);
    expect((await owner.get(`/api/admin/bookings/${id}`)).body.booking.total_price).toBe(40000);
  });

  it('unit dengan riwayat booking tidak bisa dihapus (R8)', async () => {
    const owner = await asRole('owner');
    await book({ camera_model_id: MODEL.W810, qty_24h: 1, start_at: `${D}T10:00` });
    const res = await owner.delete(`/api/admin/units/${UNIT.W810}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('UNIT_HAS_BOOKINGS');
  });

  it('owner menambah kamera baru -> langsung tampil di katalog', async () => {
    const owner = await asRole('owner');
    const res = await owner.post('/api/admin/cameras').send({
      name: `Kamera Uji ${Date.now()}`,
      brand: 'Uji',
      type: 'digicam',
      packages: [{ code: '24h', price: 35000 }],
      units: [{ unit_code: `UJI-${Date.now() % 100000}` }],
    });
    expect(res.status).toBe(201);
    const catalog = await api().get('/api/cameras');
    expect(catalog.body.items.some((c) => c.id === res.body.camera.id)).toBe(true);
    // bersihkan: nonaktifkan agar tidak memengaruhi test lain
    await owner.patch(`/api/admin/cameras/${res.body.camera.id}`).send({ is_active: false });
  });

  it('pengaturan jam tidak valid ditolak', async () => {
    const owner = await asRole('owner');
    expect((await owner.put('/api/admin/settings').send({ open_time: '23:00', close_time: '22:00' })).status).toBe(422);
  });

  it('lokasi penyewaan disimpan owner dan tampil di /api/meta', async () => {
    const owner = await asRole('owner');
    const loc = {
      location_name: 'Oldvibescam Studio',
      location_address: 'Jl. Contoh No. 1, Denpasar',
      location_note: 'Pagar hijau',
      location_maps_url: 'https://www.google.com/maps/place/Toko/@-2.236874,113.896944,17z',
    };
    const res = await owner.put('/api/admin/settings').send(loc);
    expect(res.status).toBe(200);
    expect(res.body.settings).toMatchObject(loc);
    expect((await api().get('/api/meta')).body.settings).toMatchObject(loc);
    // koordinat diambil dari link untuk titik peta
    expect(res.body.settings.location_coords).toBe('-2.236874,113.896944');

    // link bukan https ditolak
    expect((await owner.put('/api/admin/settings').send({ location_maps_url: 'javascript:alert(1)' })).status).toBe(422);

    // dikosongkan lagi (bagian lokasi di website disembunyikan)
    const cleared = await owner.put('/api/admin/settings').send({ location_address: '', location_note: '', location_maps_url: '' });
    expect(cleared.status).toBe(200);
    expect(cleared.body.settings.location_address).toBe('');
    expect(cleared.body.settings.location_coords).toBe('');
  });
});

describe('timeline & ringkasan', () => {
  it('timeline berisi 8 unit dan blok jeda', async () => {
    const staff = await asRole('staff');
    await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` });
    const res = await staff.get('/api/admin/schedule').query({ from: D, to: D });
    expect(res.body.resources.length).toBeGreaterThanOrEqual(8);
    const buffer = res.body.events.find((e) => e.kind === 'buffer');
    expect(buffer).toMatchObject({ start: `${D}T14:00:00+07:00`, end: `${D}T15:00:00+07:00` });
  });
});
