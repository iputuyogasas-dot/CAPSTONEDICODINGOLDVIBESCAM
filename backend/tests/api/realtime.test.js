/**
 * T-128 — Real-time: booking baru muncul di semua dashboard (owner & karyawan) < 3 detik,
 * namespace admin butuh token, namespace publik tanpa data customer.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import http from 'node:http';
import { io as ioClient } from 'socket.io-client';
import { app, token, resetState, MODEL } from '../helpers.js';
import { attachSocket } from '../../src/realtime/socket.js';
import { sequelize } from '../../src/db/index.js';

let server;
let io;
let base;
const clients = [];

beforeAll(async () => {
  server = http.createServer(app);
  io = attachSocket(server);
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(resetState);
afterAll(async () => {
  clients.forEach((c) => c.close());
  io.detachBus();
  io.close();
  await new Promise((r) => server.close(r));
  await sequelize.close();
});

/** Sambung ke /admin dan pasang listener "ready" saat itu juga (hindari race). */
function connectAdmin(tok) {
  const c = connect('/admin', { token: tok });
  return new Promise((resolve, reject) => {
    c.once('ready', () => resolve(c));
    c.once('connect_error', reject);
  });
}

function connect(path, auth) {
  const c = ioClient(`${base}${path}`, { auth, transports: ['websocket'], reconnection: false });
  clients.push(c);
  return c;
}

describe('Socket.IO', () => {
  it('namespace admin menolak koneksi tanpa token', async () => {
    const c = connect('/admin', { token: 'salah' });
    const err = await new Promise((r) => c.on('connect_error', r));
    expect(err.message).toBe('UNAUTHORIZED');
  });

  it('booking baru sampai ke dashboard owner & karyawan < 3 detik; publik tanpa data customer', async () => {
    const [ownerTok, staffTok] = [await token('owner'), await token('staff')];
    const pub = connect('/', {});
    const pubReady = new Promise((r) => pub.once('connect', r));
    const [owner, staff] = await Promise.all([connectAdmin(ownerTok), connectAdmin(staffTok)]);
    await pubReady;

    const wait = (c, ev) => new Promise((r) => c.once(ev, (p) => r({ p, t: Date.now() })));
    const pending = [wait(owner, 'booking:created'), wait(staff, 'booking:created'), wait(pub, 'availability:changed')];

    const t0 = Date.now();
    const res = await fetch(`${base}/api/bookings`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        camera_model_id: MODEL.COOLPIX,
        qty_24h: 1,
        start_at: '2027-07-01T10:00',
        customer_name: 'Socket Dummy',
        customer_phone: '081288887777',
      }),
    });
    expect(res.status).toBe(201);
    const [o, s, p] = await Promise.all(pending);

    expect(o.p.customer_name).toBe('Socket Dummy');
    expect(o.t - t0).toBeLessThan(3000);
    expect(s.t - t0).toBeLessThan(3000);
    expect(p.p.camera_model_id).toBe(MODEL.COOLPIX);
    expect(JSON.stringify(p.p)).not.toMatch(/Socket Dummy|8888/);
  });

  it('customer bisa memantau status booking-nya sendiri (T-102)', async () => {
    const res = await fetch(`${base}/api/bookings`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        camera_model_id: MODEL.W810,
        qty_24h: 1,
        start_at: '2027-07-02T10:00',
        customer_name: 'Track Dummy',
        customer_phone: '081277776543',
      }),
    });
    const { booking } = await res.json();
    const pub = connect('/', {});
    if (!pub.connected) await new Promise((r) => pub.once('connect', r));
    expect(await pub.emitWithAck('track:subscribe', { code: booking.booking_code, phone_last4: '0000' })).toEqual({ ok: false });
    expect(await pub.emitWithAck('track:subscribe', { code: booking.booking_code, phone_last4: '6543' })).toEqual({ ok: true });

    const got = new Promise((r) => pub.once('booking:status', r));
    const list = await fetch(`${base}/api/admin/bookings?q=${booking.booking_code}`, {
      headers: { authorization: `Bearer ${await token('staff')}` },
    }).then((r) => r.json());
    await fetch(`${base}/api/admin/bookings/${list.items[0].id}/status`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${await token('staff')}` },
      body: JSON.stringify({ action: 'confirm' }),
    });
    expect(await got).toEqual({ booking_code: booking.booking_code, status: 'DIKONFIRMASI' });
  });
});
