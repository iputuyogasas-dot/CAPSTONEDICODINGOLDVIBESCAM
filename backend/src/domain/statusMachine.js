/**
 * T-066 — State machine status booking (PRD 9, ERD 4, analysis A-06).
 *
 *   MENUNGGU_PEMBAYARAN -> DIKONFIRMASI | DITOLAK | DIBATALKAN | KEDALUWARSA (sistem)
 *   DIKONFIRMASI        -> SEDANG_DISEWA | DIBATALKAN
 *   SEDANG_DISEWA       -> SELESAI
 *   BLOKIR              -> DIBATALKAN (hapus blokir)
 *   SELESAI / DITOLAK / DIBATALKAN / KEDALUWARSA -> final
 */
export const ACTIONS = {
  confirm: { label: 'Konfirmasi pembayaran', from: ['MENUNGGU_PEMBAYARAN'], to: 'DIKONFIRMASI' },
  reject: { label: 'Tolak', from: ['MENUNGGU_PEMBAYARAN'], to: 'DITOLAK' },
  pickup: { label: 'Tandai diambil', from: ['DIKONFIRMASI'], to: 'SEDANG_DISEWA' },
  complete: { label: 'Tandai selesai', from: ['SEDANG_DISEWA'], to: 'SELESAI' },
  cancel: { label: 'Batalkan', from: ['MENUNGGU_PEMBAYARAN', 'DIKONFIRMASI', 'BLOKIR'], to: 'DIBATALKAN' },
  expire: { label: 'Kedaluwarsa', from: ['MENUNGGU_PEMBAYARAN'], to: 'KEDALUWARSA', systemOnly: true },
};

export const DEPOSIT_TYPES = ['ktp', 'kartu_pelajar', 'ktm', 'lainnya'];

/** Aksi yang boleh dilakukan user dashboard pada status tertentu. */
export function allowedActions(status) {
  return Object.entries(ACTIONS)
    .filter(([, a]) => !a.systemOnly && a.from.includes(status))
    .map(([key]) => key);
}

/** @returns {{ ok: true, to: string } | { ok: false, message: string }} */
export function resolveTransition(fromStatus, action, { system = false } = {}) {
  const a = ACTIONS[action];
  if (!a) return { ok: false, message: `Aksi '${action}' tidak dikenal` };
  if (a.systemOnly && !system) return { ok: false, message: 'Aksi ini hanya dijalankan sistem' };
  if (!a.from.includes(fromStatus)) {
    return { ok: false, message: `Booking berstatus ${fromStatus} tidak bisa di-"${a.label.toLowerCase()}"` };
  }
  return { ok: true, to: a.to };
}
