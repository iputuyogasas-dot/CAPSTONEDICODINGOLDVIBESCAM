/** Sama dengan backend/src/utils/phone.js — normalisasi ke 628xxxxxxxxx (null bila tidak valid). */
export function normalizePhone(input) {
  let d = String(input ?? '').replace(/\D/g, '')
  if (d.startsWith('0')) d = `62${d.slice(1)}`
  else if (d.startsWith('8')) d = `62${d}`
  return /^628\d{7,12}$/.test(d) ? d : null
}
