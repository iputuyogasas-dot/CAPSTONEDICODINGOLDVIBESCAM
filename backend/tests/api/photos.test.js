/**
 * T-136..T-138 — Hasil foto customer & ganti/urutkan foto produk.
 */
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { api, asRole, resetState, MODEL } from '../helpers.js';
import { sequelize, execute, select } from '../../src/db/index.js';
import { env } from '../../src/config/env.js';

// PNG 1x1 yang valid
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const fileOf = (url) => path.resolve(env.uploadDir, url.replace(/^\/uploads\//, ''));
const uploaded = [];

beforeEach(async () => {
  await resetState();
  await execute('DELETE FROM camera_sample_photos');
});
afterAll(async () => {
  // bersihkan file & foto produk uji
  for (const u of uploaded) fs.rmSync(fileOf(u), { force: true });
  await execute("DELETE FROM camera_images WHERE url LIKE '/uploads/%'");
  await execute('DELETE FROM camera_sample_photos');
  await sequelize.close();
});

async function uploadSamples(n, fields = {}) {
  const owner = await asRole('owner');
  let req = owner.post(`/api/admin/cameras/${MODEL.XA3}/sample-photos`);
  for (let i = 0; i < n; i++) req = req.attach('files', PNG, { filename: `hasil-${i}.png`, contentType: 'image/png' });
  for (const [k, v] of Object.entries(fields)) req = req.field(k, v);
  const res = await req;
  res.body.items?.forEach((p) => uploaded.push(p.url));
  return res;
}

describe('hasil foto customer (T-137)', () => {
  it('owner mengunggah beberapa foto sekaligus dengan caption & kredit', async () => {
    const res = await uploadSamples(2, { caption: 'Wisuda di kampus', credit: '@customer.dummy' });
    expect(res.status).toBe(201);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.items[0]).toMatchObject({ caption: 'Wisuda di kampus', credit: '@customer.dummy', is_published: true });
    expect(fs.existsSync(fileOf(res.body.items[0].url))).toBe(true);
  });

  it('karyawan tidak boleh mengelola hasil foto (403)', async () => {
    const staff = await asRole('staff');
    const res = await staff
      .post(`/api/admin/cameras/${MODEL.XA3}/sample-photos`)
      .attach('files', PNG, { filename: 'x.png', contentType: 'image/png' });
    expect(res.status).toBe(403);
  });

  it('publik hanya melihat foto yang ditampilkan; muncul di galeri & detail kamera', async () => {
    const { body } = await uploadSamples(2);
    const owner = await asRole('owner');
    await owner.patch(`/api/admin/sample-photos/${body.items[1].id}`).send({ is_published: false });

    const gallery = await api().get('/api/sample-photos').query({ camera_model_id: MODEL.XA3 });
    expect(gallery.body.total).toBe(1);
    expect(gallery.body.cameras.find((c) => c.camera_model_id === MODEL.XA3).count).toBe(1);

    const detail = await api().get(`/api/cameras/${MODEL.XA3}`);
    expect(detail.body.sample_photos).toHaveLength(1);
    expect(detail.body.sample_photos[0].id).toBe(body.items[0].id);
  });

  it('regresi: menyembunyikan foto tidak menghapus caption & kredit', async () => {
    const { body } = await uploadSamples(1, { caption: 'Konser', credit: '@kredit' });
    const owner = await asRole('owner');
    const res = await owner.patch(`/api/admin/sample-photos/${body.items[0].id}`).send({ is_published: false });
    expect(res.body.items[0]).toMatchObject({ caption: 'Konser', credit: '@kredit', is_published: false });
    // string kosong tetap bisa mengosongkan kolom
    const cleared = await owner.patch(`/api/admin/sample-photos/${body.items[0].id}`).send({ caption: '' });
    expect(cleared.body.items[0].caption).toBeNull();
    expect(cleared.body.items[0].credit).toBe('@kredit');
  });

  it('urutan bisa digeser', async () => {
    const { body } = await uploadSamples(3);
    const owner = await asRole('owner');
    const [first, second] = body.items;
    const res = await owner.patch(`/api/admin/sample-photos/${second.id}`).send({ move: 'up' });
    expect(res.body.items[0].id).toBe(second.id);
    expect(res.body.items[1].id).toBe(first.id);
  });

  it('hapus foto ikut menghapus file', async () => {
    const { body } = await uploadSamples(1);
    const owner = await asRole('owner');
    const res = await owner.delete(`/api/admin/sample-photos/${body.items[0].id}`);
    expect(res.body.items).toHaveLength(0);
    expect(fs.existsSync(fileOf(body.items[0].url))).toBe(false);
  });

  it('format bukan gambar ditolak dan tidak meninggalkan file', async () => {
    const owner = await asRole('owner');
    const before = fs.readdirSync(path.resolve(env.uploadDir, 'samples')).length;
    const res = await owner
      .post(`/api/admin/cameras/${MODEL.XA3}/sample-photos`)
      .attach('files', Buffer.from('bukan gambar'), { filename: 'x.txt', contentType: 'text/plain' });
    expect(res.status).toBe(422);
    expect(fs.readdirSync(path.resolve(env.uploadDir, 'samples')).length).toBe(before);
  });

  it('kamera tidak ada -> 404 dan file yang terunggah dibersihkan', async () => {
    const owner = await asRole('owner');
    const before = fs.readdirSync(path.resolve(env.uploadDir, 'samples')).length;
    const res = await owner
      .post('/api/admin/cameras/99999/sample-photos')
      .attach('files', PNG, { filename: 'x.png', contentType: 'image/png' });
    expect(res.status).toBe(404);
    expect(fs.readdirSync(path.resolve(env.uploadDir, 'samples')).length).toBe(before);
  });
});

describe('regresi: PATCH sebagian tidak mengosongkan kolom lain', () => {
  it('ubah status unit saja -> warna & catatan tetap', async () => {
    const owner = await asRole('owner');
    await owner.patch('/api/admin/units/1').send({ condition_note: 'Lensa mulus' });
    const res = await owner.patch('/api/admin/units/1').send({ status: 'maintenance' });
    expect(res.body.unit).toMatchObject({ color: 'putih', condition_note: 'Lensa mulus', status: 'maintenance' });
    await owner.patch('/api/admin/units/1').send({ status: 'active', condition_note: '' });
  });

  it('nonaktifkan kamera saja -> deskripsi & spesifikasi tetap', async () => {
    const owner = await asRole('owner');
    const res = await owner.patch(`/api/admin/cameras/${MODEL.W810}`).send({ is_active: false });
    expect(res.body.camera.description).toBeTruthy();
    expect(res.body.camera.sensor).toBeTruthy();
    await owner.patch(`/api/admin/cameras/${MODEL.W810}`).send({ is_active: true });
  });

  it('tambah unit tanpa warna -> tersimpan null', async () => {
    const owner = await asRole('owner');
    const res = await owner.post('/api/admin/units').send({ camera_model_id: MODEL.W810, unit_code: `W810-UJI${Date.now() % 10000}` });
    expect(res.status).toBe(201);
    expect(res.body.unit.color).toBeNull();
    await owner.delete(`/api/admin/units/${res.body.unit.id}`);
  });
});

describe('foto produk: ganti & urutkan (T-138)', () => {
  it('ganti foto mempertahankan status foto utama dan menghapus file lama', async () => {
    const owner = await asRole('owner');
    const added = await owner
      .post(`/api/admin/cameras/${MODEL.W810}/images`)
      .attach('file', PNG, { filename: 'a.png', contentType: 'image/png' });
    expect(added.status).toBe(201);
    const img = added.body.camera.images.find((i) => i.url.startsWith('/uploads/'));
    uploaded.push(img.url);
    await owner.patch(`/api/admin/images/${img.id}`).send({ is_primary: true });

    const replaced = await owner
      .post(`/api/admin/images/${img.id}/replace`)
      .attach('file', PNG, { filename: 'b.png', contentType: 'image/png' });
    expect(replaced.status).toBe(200);
    const after = replaced.body.camera.images.find((i) => i.id === img.id);
    uploaded.push(after.url);
    expect(after.url).not.toBe(img.url);
    expect(after.is_primary).toBe(true);
    expect(fs.existsSync(fileOf(img.url))).toBe(false);
    expect(fs.existsSync(fileOf(after.url))).toBe(true);
  });

  it('geser urutan foto produk', async () => {
    const owner = await asRole('owner');
    const res = await owner.post(`/api/admin/cameras/${MODEL.IXUS230}/images`).send({ url: 'https://example.com/b.jpg' });
    const imgs = res.body.camera.images;
    const last = imgs[imgs.length - 1];
    await owner.patch(`/api/admin/images/${last.id}`).send({ move: 'up' });
    const rows = await select('SELECT id FROM camera_images WHERE camera_model_id = :m ORDER BY sort_order, id', { m: MODEL.IXUS230 });
    expect(rows[0].id).toBe(last.id);
  });
});
