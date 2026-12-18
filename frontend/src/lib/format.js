export function rupiah(n) {
  if (n === null || n === undefined) return '-'
  return 'Rp' + Number(n).toLocaleString('id-ID')
}

/** Rp50.000 -> "Rp50rb" */
export function rupiahShort(n) {
  if (n === null || n === undefined) return '-'
  if (n >= 1000 && n % 1000 === 0) return `Rp${n / 1000}rb`
  return rupiah(n)
}

export function durationLabel(qty24, qty6) {
  const parts = []
  if (qty24) parts.push(qty24 === 1 ? '24 jam' : `${qty24} × 24 jam`)
  if (qty6) parts.push(qty6 === 1 ? '6 jam' : `${qty6} × 6 jam`)
  const hours = qty24 * 24 + qty6 * 6
  return parts.length > 1 || qty24 > 1 || qty6 > 1 ? `${hours} jam (${parts.join(' + ')})` : parts[0] || '-'
}

export const TYPE_LABEL = {
  mirrorless: 'Mirrorless',
  digicam: 'Digicam',
  instant: 'Kamera instan',
}

export const STATUS_LABEL = {
  MENUNGGU_PEMBAYARAN: 'Menunggu pembayaran',
  DIKONFIRMASI: 'Dikonfirmasi',
  SEDANG_DISEWA: 'Sedang disewa',
  SELESAI: 'Selesai',
  DITOLAK: 'Ditolak',
  DIBATALKAN: 'Dibatalkan',
  KEDALUWARSA: 'Kedaluwarsa',
  BLOKIR: 'Blokir',
}

// Warna status dari DOCS/style.json (color.status)
export const STATUS_STYLE = {
  MENUNGGU_PEMBAYARAN: 'bg-mustard-100 text-warn',
  DIKONFIRMASI: 'bg-sky-100 text-info',
  SEDANG_DISEWA: 'bg-forest-100 text-forest-900',
  SELESAI: 'bg-paper-200 text-ink-700',
  DITOLAK: 'bg-bad-soft text-bad',
  DIBATALKAN: 'bg-bad-soft text-bad',
  KEDALUWARSA: 'bg-paper-200 text-ink-500',
  BLOKIR: 'bg-blush-100 text-blush-700',
}

export const DEPOSIT_LABEL = {
  ktp: 'KTP',
  kartu_pelajar: 'Kartu pelajar',
  ktm: 'KTM',
  lainnya: 'Lainnya',
}

export const SOURCE_LABEL = { web: 'Website', manual: 'Manual', block: 'Blokir' }
