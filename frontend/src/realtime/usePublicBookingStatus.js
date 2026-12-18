import { useBookingStatusSocket } from './publicSocket'

/** T-102 — status di halaman cek status ikut ter-update real-time. */
export function usePublicBookingStatus(code, last4, onUpdate) {
  useBookingStatusSocket(code, last4, onUpdate)
}
