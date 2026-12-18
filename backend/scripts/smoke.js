/**
 * T-121 — Smoke test alur utama terhadap URL mana pun (lokal atau URL publik demo).
 *   BASE_URL=https://demo.example.com STAFF_EMAIL=... STAFF_PASSWORD=... node scripts/smoke.js
 *
 * Alur: health -> katalog -> rekomendasi -> slot -> pesan -> booking muncul real-time di
 * dashboard -> karyawan konfirmasi -> cek status -> batalkan booking uji (bersih-bersih).
 */
import { io } from 'socket.io-client';

const BASE = (process.env.BASE_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const STAFF = {
  email: process.env.STAFF_EMAIL ?? 'karyawan@oldvibescam.test',
  password: process.env.STAFF_PASSWORD ?? 'karyawan12345',
};

let step = 0;
async function check(name, fn) {
  step++;
  const t = Date.now();
  try {
    const out = await fn();
    console.log(`✓ ${step}. ${name} (${Date.now() - t} ms)${out ? ` — ${out}` : ''}`);
  } catch (err) {
    console.error(`✗ ${step}. ${name}: ${err.message}`);
    process.exit(1);
  }
}

async function call(method, path, { body, token } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, body: json };
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// Cari tanggal 20–40 hari ke depan agar tidak bentrok dengan data nyata
const day = new Date(Date.now() + (20 + Math.floor(Math.random() * 20)) * 86400_000 + 7 * 3600_000)
  .toISOString()
  .slice(0, 10);

let token;
let booking;
let socket;

await check('health + koneksi DB (WIB)', async () => {
  const r = await call('GET', '/api/health');
  assert(r.status === 200 && r.body.db?.ok, `status ${r.status}`);
  assert(r.body.db.time_zone === '+07:00', `time_zone DB ${r.body.db.time_zone}`);
  return `${r.body.time}`;
});

await check('halaman utama tersaji (SPA)', async () => {
  const res = await fetch(`${BASE}/kamera`);
  const html = await res.text();
  assert(res.status === 200 && html.includes('<div id="root">'), `status ${res.status}`);
});

await check('katalog 7+ model', async () => {
  const r = await call('GET', '/api/cameras');
  assert(r.status === 200 && r.body.items.length >= 7, `items ${r.body.items?.length}`);
  return `${r.body.items.length} model`;
});

await check('rekomendasi "foto instan" Rp50rb', async () => {
  const r = await call('POST', '/api/recommendations', {
    body: { purpose: 'foto-instan', budget: 50000, duration: { qty_24h: 1, qty_6h: 0 } },
  });
  assert(r.status === 200 && r.body.results.length, 'tidak ada hasil');
  return r.body.results[0].name;
});

let slotTime;
await check(`slot Nikon Coolpix S6400 ${day}`, async () => {
  const r = await call('GET', `/api/cameras/7/slots?date=${day}&qty_24h=1`);
  slotTime = r.body.slots?.find((s) => s.available)?.time;
  assert(slotTime, 'tidak ada slot kosong');
  return `pertama kosong ${slotTime}`;
});

await check('login karyawan', async () => {
  const r = await call('POST', '/api/auth/login', { body: STAFF });
  assert(r.status === 200, r.body.error?.message ?? `status ${r.status}`);
  token = r.body.token;
});

await check('socket dashboard terhubung', async () => {
  socket = io(`${BASE}/admin`, { auth: { token }, transports: ['websocket'], reconnection: false });
  await new Promise((resolve, reject) => {
    socket.once('ready', resolve);
    socket.once('connect_error', reject);
    setTimeout(() => reject(new Error('timeout')), 8000);
  });
});

await check('pesan kamera + muncul real-time di dashboard < 3 dtk', async () => {
  const got = new Promise((resolve, reject) => {
    socket.on('booking:created', (p) => p.customer_name === 'Smoke Test (dummy)' && resolve(Date.now()));
    setTimeout(() => reject(new Error('event booking:created tidak datang dalam 5 dtk')), 5000);
  });
  const t0 = Date.now();
  const r = await call('POST', '/api/bookings', {
    body: {
      camera_model_id: 7,
      qty_24h: 1,
      start_at: `${day}T${slotTime}:00+07:00`,
      customer_name: 'Smoke Test (dummy)',
      customer_phone: '081200007777',
      notes: 'Booking otomatis smoke test - aman dihapus',
    },
  });
  assert(r.status === 201, r.body.error?.message ?? `status ${r.status}`);
  booking = r.body.booking;
  const latency = (await got) - t0;
  assert(latency < 3000, `latensi ${latency} ms`);
  return `${booking.booking_code}, event ${latency} ms`;
});

await check('pesan jam yang sama ditolak (anti double booking)', async () => {
  const r = await call('POST', '/api/bookings', {
    body: { camera_model_id: 7, qty_24h: 1, start_at: booking.start_at, customer_name: 'Smoke Dua', customer_phone: '081200007778' },
  });
  assert(r.status === 409, `status ${r.status}`);
});

let bookingId;
await check('karyawan konfirmasi pembayaran', async () => {
  const list = await call('GET', `/api/admin/bookings?q=${booking.booking_code}`, { token });
  bookingId = list.body.items[0].id;
  const r = await call('PATCH', `/api/admin/bookings/${bookingId}/status`, { token, body: { action: 'confirm' } });
  assert(r.status === 200 && r.body.booking.status === 'DIKONFIRMASI', `status ${r.status}`);
});

await check('cek status oleh customer', async () => {
  const r = await call('GET', `/api/bookings/track?code=${booking.booking_code}&phone_last4=7777`);
  assert(r.status === 200 && r.body.booking.status === 'DIKONFIRMASI', `status ${r.status}`);
});

await check('bersih-bersih: batalkan booking uji', async () => {
  const r = await call('PATCH', `/api/admin/bookings/${bookingId}/status`, {
    token,
    body: { action: 'cancel', note: 'Smoke test' },
  });
  assert(r.status === 200, `status ${r.status}`);
});

socket?.close();
console.log(`\nSemua ${step} langkah lulus untuk ${BASE}`);
