import { useEffect, useRef } from 'react'
import { io } from 'socket.io-client'
import { BACKEND_ORIGIN } from '../lib/api'

/** Satu koneksi socket publik dipakai bersama (lazy). */
let socket = null
let users = 0

function acquire() {
  if (!socket) socket = io(BACKEND_ORIGIN || '/', { transports: ['websocket', 'polling'] })
  users++
  return socket
}

function release() {
  users--
  if (users <= 0 && socket) {
    socket.close()
    socket = null
    users = 0
  }
}

/**
 * T-100 — Panggil `onChange(payload)` saat ketersediaan berubah.
 * `modelId` opsional: hanya untuk model tertentu (perubahan katalog umum tetap diteruskan).
 */
export function useAvailabilityChanged(onChange, modelId) {
  const cb = useRef(onChange)
  useEffect(() => {
    cb.current = onChange
  }, [onChange])

  useEffect(() => {
    const s = acquire()
    const handler = (p) => {
      if (modelId && p.camera_model_id && Number(p.camera_model_id) !== Number(modelId)) return
      cb.current?.(p)
    }
    s.on('availability:changed', handler)
    return () => {
      s.off('availability:changed', handler)
      release()
    }
  }, [modelId])
}

/** T-102 — pantau status satu booking (setelah verifikasi kode + 4 digit WA). */
export function useBookingStatusSocket(code, last4, onUpdate) {
  const cb = useRef(onUpdate)
  useEffect(() => {
    cb.current = onUpdate
  }, [onUpdate])

  useEffect(() => {
    if (!code || !last4) return
    const s = acquire()
    const subscribe = () => s.emit('track:subscribe', { code, phone_last4: last4 })
    const handler = (p) => p.booking_code === code && cb.current?.(p)
    s.on('connect', subscribe)
    if (s.connected) subscribe()
    s.on('booking:status', handler)
    return () => {
      s.off('connect', subscribe)
      s.off('booking:status', handler)
      release()
    }
  }, [code, last4])
}
