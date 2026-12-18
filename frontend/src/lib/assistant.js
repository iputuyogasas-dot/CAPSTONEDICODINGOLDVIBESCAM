/**
 * T-141 — Asisten AI (layanan tim AE) lewat backend /api/assistant/*.
 * Frontend tidak pernah memanggil layanan AI langsung (kunci & cek jadwal ada di backend).
 */
import { useEffect, useState } from 'react'
import { api } from './api'

// Layanan AI bisa cold start beberapa detik; kontrak AE menyarankan timeout 30 detik
const AI_TIMEOUT = 30000

let statusPromise = null

/** Status fitur AI (disimpan sekali per muat halaman). */
export function fetchAssistantStatus() {
  if (!statusPromise) {
    statusPromise = api
      .get('/assistant/status', { timeout: AI_TIMEOUT })
      .then((r) => r.data)
      .catch(() => ({ enabled: false, ok: false }))
  }
  return statusPromise
}

export function useAssistantStatus() {
  const [status, setStatus] = useState(null)
  useEffect(() => {
    let alive = true
    fetchAssistantStatus().then((s) => alive && setStatus(s))
    return () => {
      alive = false
    }
  }, [])
  return status
}

export async function parseNeed(text) {
  const res = await api.post('/assistant/parse-need', { text }, { timeout: AI_TIMEOUT })
  return res.data
}

export async function sendChat({ pesan, riwayat, konteks, startAt }) {
  const res = await api.post(
    '/assistant/chat',
    { pesan, riwayat, konteks, start_at: startAt ?? null },
    { timeout: AI_TIMEOUT },
  )
  return res.data
}

/** Link ke halaman detail kamera dengan paket & jadwal terisi (F4.3). */
export function bookingLinkFromCard(r) {
  const q = new URLSearchParams({ qty_24h: r.qty_24h, qty_6h: r.qty_6h })
  if (r.start_at) {
    q.set('date', r.start_at.slice(0, 10))
    q.set('time', r.start_at.slice(11, 16))
  }
  return `/kamera/${r.camera_model_id}?${q.toString()}#sewa`
}
