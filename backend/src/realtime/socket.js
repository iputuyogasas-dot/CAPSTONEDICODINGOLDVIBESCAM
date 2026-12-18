/**
 * T-097 Socket.IO server, T-098 jembatan event domain -> socket.
 *
 * Namespace:
 *   /admin  — butuh JWT (handshake.auth.token), semua owner & karyawan join room 'admin'.
 *             Event: booking:created, booking:updated, availability:changed, booking:late
 *   /       — publik tanpa login. Event: availability:changed (tanpa data customer).
 *             Customer bisa join room status booking lewat 'track:subscribe'
 *             { code, phone_last4 } (diverifikasi sama seperti cek status) -> booking:status (T-102).
 */
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { userFromToken } from '../middlewares/auth.js';
import { bus, EVENTS } from './bus.js';
import * as bookingRepo from '../repositories/booking.repo.js';
import { phoneLast4 } from '../utils/phone.js';

export const USER_DEACTIVATED = 'user:deactivated';

export function attachSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: env.corsOrigin, credentials: true },
    pingInterval: 20_000,
    pingTimeout: 20_000,
  });

  // ── /admin ────────────────────────────────────────────────────────────────
  const admin = io.of('/admin');
  admin.use(async (socket, next) => {
    try {
      const user = await userFromToken(socket.handshake.auth?.token);
      if (!user) return next(new Error('UNAUTHORIZED'));
      socket.data.user = user;
      next();
    } catch (err) {
      next(err);
    }
  });
  admin.on('connection', (socket) => {
    socket.join('admin');
    socket.join(`user:${socket.data.user.id}`);
    socket.emit('ready', { user: socket.data.user });
  });

  // ── / (publik) ────────────────────────────────────────────────────────────
  io.on('connection', (socket) => {
    socket.on('track:subscribe', async (payload, ack) => {
      try {
        const code = String(payload?.code ?? '').trim().toUpperCase();
        const last4 = String(payload?.phone_last4 ?? '').trim();
        const b = code ? await bookingRepo.getBookingByCode(code) : null;
        if (!b || b.source === 'block' || phoneLast4(b.customer_phone) !== last4) {
          return ack?.({ ok: false });
        }
        // Satu socket hanya memantau satu booking
        for (const room of socket.rooms) if (room.startsWith('booking:')) socket.leave(room);
        socket.join(`booking:${b.booking_code}`);
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false });
      }
    });
  });

  // ── Jembatan bus -> socket ────────────────────────────────────────────────
  const onCreated = (p) => admin.to('admin').emit(EVENTS.BOOKING_CREATED, p);
  const onUpdated = (p) => {
    admin.to('admin').emit(EVENTS.BOOKING_UPDATED, p);
    io.to(`booking:${p.booking_code}`).emit('booking:status', { booking_code: p.booking_code, status: p.status });
  };
  const onAvailability = (p) => {
    const publicPayload = {
      camera_model_id: p.camera_model_id ?? null,
      start_at: p.start_at ?? null,
      end_at: p.end_at ?? null,
      reason: p.reason ?? 'booking',
    };
    io.emit(EVENTS.AVAILABILITY_CHANGED, publicPayload);
    admin.to('admin').emit(EVENTS.AVAILABILITY_CHANGED, publicPayload);
  };
  const onLate = (p) => admin.to('admin').emit(EVENTS.BOOKING_LATE, p);
  const onDeactivated = (userId) => admin.in(`user:${userId}`).disconnectSockets(true);

  bus.on(EVENTS.BOOKING_CREATED, onCreated);
  bus.on(EVENTS.BOOKING_UPDATED, onUpdated);
  bus.on(EVENTS.AVAILABILITY_CHANGED, onAvailability);
  bus.on(EVENTS.BOOKING_LATE, onLate);
  bus.on(USER_DEACTIVATED, onDeactivated);

  io.detachBus = () => {
    bus.off(EVENTS.BOOKING_CREATED, onCreated);
    bus.off(EVENTS.BOOKING_UPDATED, onUpdated);
    bus.off(EVENTS.AVAILABILITY_CHANGED, onAvailability);
    bus.off(EVENTS.BOOKING_LATE, onLate);
    bus.off(USER_DEACTIVATED, onDeactivated);
  };
  return io;
}
