import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { io } from 'socket.io-client'
import { BACKEND_ORIGIN, getToken } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/Toast'
import { fmtDateTimeShort } from '../lib/time'
import { STATUS_LABEL } from '../lib/format'

/**
 * T-099 — Real-time dashboard (owner & karyawan).
 *   - Socket.IO namespace /admin dengan JWT.
 *   - `version` naik setiap ada event -> halaman memuat ulang data diam-diam.
 *   - Toast + suara untuk booking baru & perubahan dari pengguna lain.
 * T-101 — Bila socket terputus, fallback polling tiap 5 detik.
 */
const RealtimeContext = createContext({ version: 0, status: 'offline', muted: false, setMuted: () => {} })

const POLL_MS = 5000
const MUTE_KEY = 'ovc_mute'

function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const now = ctx.currentTime
    ;[880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = freq
      osc.type = 'sine'
      gain.gain.setValueAtTime(0.0001, now + i * 0.15)
      gain.gain.exponentialRampToValueAtTime(0.2, now + i * 0.15 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.15 + 0.14)
      osc.connect(gain).connect(ctx.destination)
      osc.start(now + i * 0.15)
      osc.stop(now + i * 0.15 + 0.15)
    })
    setTimeout(() => ctx.close(), 600)
  } catch {
    /* audio diblokir browser sampai ada interaksi pengguna */
  }
}

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

export function RealtimeProvider({ children }) {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [version, setVersion] = useState(0)
  const [status, setStatus] = useState('connecting')
  const [muted, setMutedState] = useState(readMuted)
  const mutedRef = useRef(muted)
  const bump = useCallback(() => setVersion((v) => v + 1), [])

  const setMuted = useCallback((m) => {
    mutedRef.current = m
    setMutedState(m)
    try {
      localStorage.setItem(MUTE_KEY, m ? '1' : '0')
    } catch {
      /* abaikan */
    }
  }, [])

  // Koneksi socket
  useEffect(() => {
    if (!user) return
    const socket = io(`${BACKEND_ORIGIN}/admin`, {
      auth: (cb) => cb({ token: getToken() }),
      transports: ['websocket', 'polling'],
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    })

    socket.on('connect', () => {
      setStatus('online')
      bump() // sinkronkan data yang mungkin terlewat saat terputus
    })
    socket.on('disconnect', () => setStatus('offline'))
    socket.on('connect_error', () => setStatus('offline'))

    socket.on('booking:created', (p) => {
      bump()
      if (p.actor_id === user.id || p.source === 'block') return
      if (!mutedRef.current) beep()
      toast.show(`${p.customer_name} · ${p.model_name} · ambil ${fmtDateTimeShort(p.start_at)}`, {
        tone: 'new',
        title: p.source === 'web' ? `Booking baru ${p.booking_code}` : `Booking manual ${p.booking_code}`,
        duration: 8000,
        action: { label: 'Lihat', onClick: () => navigate(`/admin/booking/${p.id}`) },
      })
    })

    socket.on('booking:updated', (p) => {
      bump()
      if (p.actor_id === user.id || p.action === 'late') return
      if (p.action === 'expire') {
        toast.show(`${p.booking_code} kedaluwarsa (belum dibayar). Slot dilepas.`, { title: 'Booking kedaluwarsa' })
      } else if (p.actor_id) {
        const what =
          p.action === 'extend' ? 'diperpanjang' : p.action === 'move_unit' ? `dipindah ke ${p.unit_code}` : `→ ${STATUS_LABEL[p.status]}`
        toast.show(`${p.booking_code} ${what}`, { title: 'Diubah pengguna lain' })
      }
    })

    socket.on('booking:late', (p) => {
      if (!mutedRef.current) beep()
      toast.show(`${p.customer_name} · ${p.model_name} (${p.unit_code}) belum dikembalikan.`, {
        tone: 'error',
        title: `Terlambat kembali: ${p.booking_code}`,
        duration: 10000,
        action: { label: 'Buka', onClick: () => navigate(`/admin/booking/${p.id}`) },
      })
    })

    socket.on('availability:changed', bump)

    return () => {
      socket.removeAllListeners()
      socket.close()
    }
  }, [user, bump, toast, navigate])

  // T-101 — fallback polling saat socket tidak terhubung
  useEffect(() => {
    if (status === 'online') return
    const t = setInterval(bump, POLL_MS)
    return () => clearInterval(t)
  }, [status, bump])

  const value = useMemo(() => ({ version, status, muted, setMuted }), [version, status, muted, setMuted])
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRealtime() {
  return useContext(RealtimeContext)
}
