/**
 * Event bus domain -> real-time (T-098).
 * Service memanggil emitAfterCommit(t, ...) supaya event hanya terkirim bila
 * transaksi benar-benar commit (tidak ada event untuk transaksi yang di-rollback).
 */
import { EventEmitter } from 'node:events';

export const bus = new EventEmitter();
bus.setMaxListeners(50);

export const EVENTS = {
  BOOKING_CREATED: 'booking:created',
  BOOKING_UPDATED: 'booking:updated',
  AVAILABILITY_CHANGED: 'availability:changed',
  BOOKING_LATE: 'booking:late',
};

export function emitAfterCommit(transaction, event, payload) {
  if (transaction?.afterCommit) transaction.afterCommit(() => bus.emit(event, payload));
  else bus.emit(event, payload);
}
