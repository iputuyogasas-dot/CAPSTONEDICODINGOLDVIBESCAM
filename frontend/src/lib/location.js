// Lokasi ambil & kembali kamera, dari pengaturan owner (GET /api/meta -> settings.location_*).
import { useMeta } from './meta'

const enc = encodeURIComponent

// Koordinat dari link Google Maps panjang (sama dengan backend location.service.js), untuk pratinjau
// sebelum disimpan. Link pendek (maps.app.goo.gl) di-resolve backend saat disimpan -> settings.location_coords.
const PATTERNS = [
  /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/,
  /@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/,
  /\/search\/(-?\d{1,2}(?:\.\d+)?),\+?(-?\d{1,3}(?:\.\d+)?)/,
  /[?&](?:q|query|ll|destination)=(-?\d{1,2}(?:\.\d+)?),(?:\+|\s)?(-?\d{1,3}(?:\.\d+)?)/,
]
function coordsFrom(url) {
  if (!url) return null
  for (const re of PATTERNS) {
    const m = url.match(re)
    if (m) return `${Number(m[1])},${Number(m[2])}`
  }
  return null
}

export function locationFrom(settings = {}) {
  const name = settings.location_name?.trim() || 'Oldvibescam'
  const address = settings.location_address?.trim() ?? ''
  const note = settings.location_note?.trim() ?? ''
  const link = settings.location_maps_url?.trim() ?? ''
  // Urutan titik peta: link yang sedang diketik (pratinjau admin) -> koordinat tersimpan -> alamat.
  // Nama toko tidak dipakai: toko yang belum terdaftar di Google bisa membuat titiknya meleset.
  const query =
    coordsFrom(link) ||
    settings.location_coords?.trim() ||
    address
      .split(/\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .join(', ')
  return {
    has: Boolean(address), // tanpa alamat, bagian lokasi disembunyikan
    name,
    address,
    short: address.split('\n')[0], // baris pertama alamat, untuk teks satu baris
    note,
    mapsUrl: link || `https://www.google.com/maps/search/?api=1&query=${enc(query)}`,
    embedUrl: `https://www.google.com/maps?q=${enc(query)}&z=16&output=embed`,
  }
}

/** Lokasi dari pengaturan publik (meta). */
export function useLocationInfo() {
  return locationFrom(useMeta().settings)
}
