import { useEffect, useState } from 'react'
import { api } from './api'

let cache = null
let inflight = null

const FALLBACK = {
  settings: {
    open_time: '06:00',
    close_time: '24:00',
    slot_interval_minutes: 30,
    buffer_minutes: 60,
    bank_info: '',
    location_name: '',
    location_address: '',
    location_note: '',
    location_maps_url: '',
    location_coords: '',
  },
  purpose_tags: [],
}

export function loadMeta() {
  if (cache) return Promise.resolve(cache)
  if (!inflight) {
    inflight = api
      .get('/meta')
      .then((r) => (cache = r.data))
      .catch(() => FALLBACK)
      .finally(() => (inflight = null))
  }
  return inflight
}

export function invalidateMeta() {
  cache = null
}

/** Info jam operasional & tag kebutuhan (di-cache sekali per sesi). */
export function useMeta() {
  const [meta, setMeta] = useState(cache ?? FALLBACK)
  useEffect(() => {
    let alive = true
    loadMeta().then((m) => alive && setMeta(m))
    return () => {
      alive = false
    }
  }, [])
  return meta
}

const toMin = (hm) => {
  const [h, m] = hm.split(':').map(Number)
  return h * 60 + (m || 0)
}

/** Daftar pilihan jam ambil, mis. ['06:00','06:30',...,'23:30']. */
export function timeOptions(settings) {
  const open = toMin(settings.open_time)
  const close = toMin(settings.close_time)
  const step = Number(settings.slot_interval_minutes) || 30
  const out = []
  for (let m = open; m < close; m += step) {
    out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
  }
  return out
}
