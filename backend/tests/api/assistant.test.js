/**
 * T-141 / T-143 — Integrasi layanan AI tim AE (memakai server AI palsu, tanpa Gemini)
 * dan analitik booking untuk owner.
 */
import http from 'node:http';
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { api, book, resetState, asRole, MODEL } from '../helpers.js';
import { sequelize, selectOne } from '../../src/db/index.js';
import { env } from '../../src/config/env.js';
import { resetAiStatusCache } from '../../src/services/ai.service.js';
import { setNowForTesting } from '../../src/utils/time.js';

const D = '2027-04-01';

// ── Server AI palsu yang mengikuti kontrak ai-service v1.0 ──────────────────
const calls = [];
let mode = 'ok';
let server;
let baseUrl;

function reply(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

const ALL_IDS = [
  'cam-m10',
  'cam-xa3',
  'cam-ixus230',
  'cam-ixus125',
  'cam-w810',
  'cam-coolpix',
  'cam-instaxevo',
];

function handle(req, res, body) {
  calls.push({ path: req.url, body, apiKey: req.headers['x-api-key'] ?? null });
  if (mode === 'down') return reply(res, 500, { error: { code: 'INTERNAL_ERROR', message: 'boom' } });
  if (req.url === '/health')
    return reply(res, 200, { status: 'ok', model_loaded: true, model_version: 'rf-test' });
  if (req.url === '/api/v1/parse-need') {
    return reply(res, 200, {
      kebutuhan: { acara: 'wisuda', gaya: 'vintage', pengalaman: 'pemula', durasi: '1_hari', budget: 100000 },
      field_kosong: [],
      sumber: 'fallback',
      di_luar_konteks: false,
      pesan: null,
    });
  }
  if (req.url === '/api/v1/recommend') {
    // Urutan dibalik dari input supaya terlihat AI yang menentukan peringkat
    const ids = [...(body.available_ids ?? ALL_IDS)].reverse().slice(0, body.top_k);
    return reply(res, 200, {
      rekomendasi: ids.map((id, i) => ({
        camera_id: id,
        nama: id,
        skor: 0.9 - i * 0.1,
        harga: 1,
        dalam_budget: true,
        alasan: `Alasan AI untuk ${id}`,
      })),
      pesan: null,
      sumber_penjelasan: 'template',
      model_version: 'rf-test',
    });
  }
  if (req.url === '/api/v1/chat') {
    const pool = body.available_ids ?? ALL_IDS;
    return reply(res, 200, {
      balasan: 'Ini kamera yang cocok',
      intent: 'minta_rekomendasi',
      confidence: 0.99,
      aksi: 'tampilkan_rekomendasi',
      saran_balasan: ['Cek jadwal'],
      rekomendasi: [...pool.slice(0, 2), 'cam-tidak-dikenal'].map((id) => ({
        camera_id: id,
        nama: id,
        skor: 0.8,
        harga: 1,
        dalam_budget: true,
        alasan: 'cocok',
      })),
      referensi: [],
      konteks: { kebutuhan: { ...(body.konteks?.kebutuhan ?? {}), acara: 'wisuda' }, menunggu: null },
      di_luar_konteks: false,
      sumber_jawaban: 'template',
      model_version: 'rf-test+intent-test',
    });
  }
  return reply(res, 404, { error: { code: 'NOT_FOUND', message: 'x' } });
}

beforeAll(async () => {
  server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => handle(req, res, raw ? JSON.parse(raw) : null));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  await resetState();
  calls.length = 0;
  mode = 'ok';
  env.ai.url = baseUrl;
  env.ai.apiKey = 'kunci-rahasia';
  env.recommender.engine = 'v1';
  resetAiStatusCache();
});

afterAll(async () => {
  env.ai.url = '';
  env.ai.apiKey = '';
  env.recommender.engine = 'v1';
  setNowForTesting(null);
  await new Promise((r) => server.close(r));
  await sequelize.close();
});

describe('asisten AI (T-141)', () => {
  it('AI_SERVICE_URL kosong -> fitur mati, chat 503 AI_DISABLED', async () => {
    env.ai.url = '';
    resetAiStatusCache();
    expect((await api().get('/api/assistant/status')).body).toMatchObject({ enabled: false });
    const res = await api().post('/api/assistant/chat').send({ pesan: 'halo' });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('AI_DISABLED');
  });

  it('status aktif + kunci antar-server dikirim dari backend', async () => {
    const res = await api().get('/api/assistant/status');
    expect(res.body).toMatchObject({ enabled: true, ok: true, model_version: 'rf-test' });
    expect(calls[0].apiKey).toBe('kunci-rahasia');
  });

  it('parse-need -> isian form website', async () => {
    const res = await api()
      .post('/api/assistant/parse-need')
      .send({ text: 'buat wisuda, pemula, 100rb sehari, foto jadul' });
    expect(res.status).toBe(200);
    expect(res.body.form).toEqual({
      purpose: 'wisuda',
      type: 'digicam',
      beginner_friendly: true,
      duration: { qty_24h: 1, qty_6h: 0 },
      budget: 100000,
    });
  });

  it('chat tanpa jadwal: available_ids null, kartu diperkaya data website, kamera tak dikenal dibuang', async () => {
    const res = await api()
      .post('/api/assistant/chat')
      .send({ pesan: 'wisuda budget 100rb', konteks: { kebutuhan: { durasi: '6_jam' }, menunggu: null } });
    expect(res.status).toBe(200);
    expect(calls.at(-1).body.available_ids).toBeNull();
    expect(res.body.action).toBe('tampilkan_rekomendasi');
    expect(res.body.recommendations.map((r) => r.camera_model_id)).toEqual([MODEL.M10, MODEL.XA3]);
    // Harga resmi website untuk paket 6 jam mirrorless
    expect(res.body.recommendations[0]).toMatchObject({ qty_24h: 0, qty_6h: 1, total_price: 50000 });
    expect(res.body.context.kebutuhan.acara).toBe('wisuda');
    expect(res.body.form.purpose).toBe('wisuda');
  });

  it('chat dengan jadwal: kamera yang bentrok (termasuk jeda) tidak masuk available_ids', async () => {
    await book({ camera_model_id: MODEL.XA3, qty_6h: 1, start_at: `${D}T08:00` });
    const res = await api()
      .post('/api/assistant/chat')
      .send({
        pesan: 'cek jadwal',
        konteks: { kebutuhan: { durasi: '6_jam' }, menunggu: null },
        start_at: `${D}T14:30`,
      });
    expect(res.status).toBe(200);
    const sent = calls.at(-1).body.available_ids;
    expect(sent).not.toContain('cam-xa3');
    expect(sent).toEqual(expect.arrayContaining(['cam-m10', 'cam-ixus230', 'cam-instaxevo']));
    expect(res.body.schedule).toMatchObject({
      start_at: `${D}T14:30:00+07:00`,
      available_count: sent.length,
    });
    // Digicam tanpa paket 6 jam dihitung 24 jam
    const digicam = res.body.recommendations.find((r) => r.camera_model_id === MODEL.IXUS230);
    if (digicam) expect(digicam).toMatchObject({ qty_24h: 1, qty_6h: 0 });
  });

  it('chat dengan jam di luar operasional -> 422 dari aturan website', async () => {
    const res = await api()
      .post('/api/assistant/chat')
      .send({ pesan: 'cek', start_at: `${D}T03:00` });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('PICKUP_OUTSIDE_HOURS');
  });

  it('layanan AI error -> 503 AI_UNAVAILABLE dengan pesan ramah', async () => {
    mode = 'down';
    const res = await api().post('/api/assistant/chat').send({ pesan: 'halo' });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('AI_UNAVAILABLE');
  });
});

describe('rekomendasi engine ai (T-141)', () => {
  const body = { purpose: 'vintage', budget: 60000, duration: { qty_24h: 1, qty_6h: 0 } };

  it('AI hanya mengurutkan ulang kandidat yang lolos filter keras backend', async () => {
    env.recommender.engine = 'ai';
    const res = await api().post('/api/recommendations').send(body);
    expect(res.status).toBe(200);
    expect(res.body.engine).toBe('ai');
    expect(res.body.ai.model_version).toBe('rf-test');
    const sent = calls.at(-1).body;
    expect(sent.kebutuhan).toMatchObject({
      acara: 'sehari_hari',
      gaya: 'vintage',
      durasi: '1_hari',
      budget: 60000,
    });
    // Mirrorless (Rp90rb) di atas anggaran+10% -> tidak pernah dikirim ke AI
    expect(sent.available_ids).not.toContain('cam-m10');
    expect(res.body.results.length).toBeGreaterThan(0);
    expect(res.body.results[0].reasons[0]).toMatch(/^Alasan AI/);
    // Harga tetap dari paket website, dan semuanya dalam anggaran + toleransi 10%
    for (const r of res.body.results) expect(r.total_price).toBeLessThanOrEqual(66000);
  });

  it('layanan AI mati -> fallback otomatis ke v1', async () => {
    env.recommender.engine = 'ai';
    mode = 'down';
    const res = await api().post('/api/recommendations').send(body);
    expect(res.status).toBe(200);
    expect(res.body.engine).toBe('v1');
    expect(res.body.results.length).toBeGreaterThan(0);
  });
});

describe('analitik owner (T-143)', () => {
  it('hanya owner; menghitung booking terealisasi, pendapatan, kamera, hari', async () => {
    const staff = await asRole('staff');
    expect((await staff.get('/api/admin/dashboard/analytics')).status).toBe(403);

    const code = (await book({ camera_model_id: MODEL.INSTAX, qty_24h: 1, start_at: `${D}T10:00` })).body
      .booking.booking_code;
    await book({ camera_model_id: MODEL.W810, qty_24h: 1, start_at: `${D}T10:00` });
    const owner = await asRole('owner');
    const { id } = await selectOne('SELECT id FROM bookings WHERE booking_code = :code', { code });
    expect((await owner.patch(`/api/admin/bookings/${id}/status`).send({ action: 'confirm' })).status).toBe(
      200,
    );

    setNowForTesting(`${D}T12:00`);
    const res = await owner.get('/api/admin/dashboard/analytics?months=3');
    expect(res.status).toBe(200);
    expect(res.body.monthly).toHaveLength(3);
    expect(res.body.monthly.at(-1)).toMatchObject({
      month: '2027-04',
      bookings: 2,
      realized: 1,
      revenue: 50000,
    });
    expect(res.body.totals).toMatchObject({
      bookings: 2,
      realized: 1,
      revenue: 50000,
      avg_duration_hours: 24,
    });
    expect(res.body.by_camera).toEqual([
      expect.objectContaining({ camera_model_id: MODEL.INSTAX, bookings: 1, share: 1 }),
    ]);
    // 1 April 2027 = Kamis
    expect(res.body.by_weekday.find((d) => d.label === 'Kamis').bookings).toBe(1);
    expect(res.body.by_package.find((p) => p.key === '24h').bookings).toBe(1);
  });
});
