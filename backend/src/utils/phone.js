/**
 * T-041 — Normalisasi nomor WhatsApp Indonesia ke format 628xxxxxxxxx.
 *   0812-3456-7890, +62 812 3456 7890, 6281234567890, 81234567890 -> 6281234567890
 */
export function normalizePhone(input) {
  if (input === null || input === undefined) return null;
  let digits = String(input).replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  if (!/^628\d{7,12}$/.test(digits)) return null;
  return digits;
}

export function phoneLast4(phone) {
  return phone ? String(phone).slice(-4) : '';
}

/** 6281234567890 -> 0812****7890 (untuk tampilan publik) */
export function maskPhone(phone) {
  if (!phone) return '';
  const local = `0${String(phone).slice(2)}`;
  return `${local.slice(0, 4)}****${local.slice(-4)}`;
}
