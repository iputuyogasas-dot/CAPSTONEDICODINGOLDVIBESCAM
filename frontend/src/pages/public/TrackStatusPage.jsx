import { useCallback, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { api, errorMessage } from '../../lib/api'
import { fmtDateTime } from '../../lib/time'
import BookingSummary from '../../components/BookingSummary'
import { Alert, Spinner } from '../../components/ui'
import { LocationCard } from '../../components/Location'
import { usePublicBookingStatus } from '../../realtime/usePublicBookingStatus'

const STATUS_INFO = {
  MENUNGGU_PEMBAYARAN: { tone: 'warn', text: 'Menunggu pembayaran. Transfer lalu kirim bukti ke admin via WhatsApp.' },
  DIKONFIRMASI: { tone: 'ok', text: 'Pembayaran sudah dikonfirmasi. Datang di jam ambil dan bawa jaminan identitas.' },
  SEDANG_DISEWA: { tone: 'info', text: 'Kamera sedang kamu sewa. Kembalikan sesuai jam kembali, ya.' },
  SELESAI: { tone: 'ok', text: 'Sewa selesai. Terima kasih sudah menyewa di Oldvibescam!' },
  DITOLAK: { tone: 'error', text: 'Pesanan ditolak admin. Hubungi admin via WhatsApp untuk info lebih lanjut.' },
  DIBATALKAN: { tone: 'error', text: 'Pesanan dibatalkan.' },
  KEDALUWARSA: {
    tone: 'error',
    text: 'Pesanan kedaluwarsa karena belum dibayar sampai 23.59 WIB di hari pengambilan. Jadwal sudah dilepas.',
  },
}

/** T-065 — cek status pesanan (kode + 4 digit WA). */
export default function TrackStatusPage() {
  const [sp, setSp] = useSearchParams()
  const [code, setCode] = useState(sp.get('code') ?? '')
  const [last4, setLast4] = useState('')
  const [booking, setBooking] = useState(null)
  const [query, setQuery] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const fetchStatus = useCallback(async (q, { silent = false } = {}) => {
    if (!silent) setLoading(true)
    try {
      const res = await api.get('/bookings/track', { params: { code: q.code, phone_last4: q.last4 } })
      setBooking(res.data.booking)
      setError('')
    } catch (err) {
      if (!silent) {
        setBooking(null)
        setError(errorMessage(err))
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  // T-102 — status ikut ter-update real-time
  const onLiveUpdate = useCallback(() => {
    if (query) fetchStatus(query, { silent: true })
  }, [query, fetchStatus])
  usePublicBookingStatus(booking?.booking_code, query?.last4, onLiveUpdate)

  async function onSubmit(e) {
    e.preventDefault()
    const q = { code: code.trim().toUpperCase(), last4: last4.trim() }
    if (!q.code || !/^\d{4}$/.test(q.last4)) {
      setError('Isi kode booking dan 4 digit terakhir nomor WhatsApp.')
      return
    }
    setQuery(q)
    setSp({ code: q.code }, { replace: true })
    fetchStatus(q)
  }

  const info = booking ? STATUS_INFO[booking.status] : null

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <h1 className="font-display text-display-lg">Cek status pesanan</h1>
      <p className="mt-1 text-sm text-muted">Masukkan kode booking dan 4 digit terakhir nomor WhatsApp kamu.</p>

      <form onSubmit={onSubmit} className="card mt-6 grid gap-3 p-4 sm:grid-cols-[1fr_8rem_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="t-code">
            Kode booking
          </label>
          <input
            id="t-code"
            className="input font-mono uppercase"
            placeholder="OVC-20261205-0001"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="t-last4">
            4 digit WA
          </label>
          <input
            id="t-last4"
            className="input tabular-nums"
            inputMode="numeric"
            maxLength={4}
            placeholder="1234"
            value={last4}
            onChange={(e) => setLast4(e.target.value.replace(/\D/g, ''))}
          />
        </div>
        <button className="btn-dark" disabled={loading}>
          {loading && <Spinner className="h-4 w-4" />} Cek
        </button>
      </form>

      <div className="mt-6 space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        {booking && (
          <>
            {info && <Alert tone={info.tone}>{info.text}</Alert>}
            <BookingSummary booking={booking} />
            {booking.status === 'MENUNGGU_PEMBAYARAN' && (
              <div className="card p-4 text-sm">
                <p className="font-semibold">Instruksi transfer</p>
                <p className="mt-1 whitespace-pre-line text-ink-soft">{booking.payment_instructions}</p>
                <p className="mt-2 text-ink-soft">
                  Batas bayar: <strong>{fmtDateTime(booking.expires_at)}</strong>
                </p>
              </div>
            )}
            {['MENUNGGU_PEMBAYARAN', 'DIKONFIRMASI'].includes(booking.status) && (
              <Alert tone="info">{booking.deposit_reminder}</Alert>
            )}
            {['MENUNGGU_PEMBAYARAN', 'DIKONFIRMASI', 'SEDANG_DISEWA'].includes(booking.status) && (
              <LocationCard title={booking.status === 'SEDANG_DISEWA' ? 'Kembalikan kamera di' : 'Ambil kamera di'} />
            )}
          </>
        )}
        {!booking && !error && (
          <p className="text-sm text-muted">
            Belum pesan? <Link to="/kamera" className="font-semibold text-accent">Lihat katalog</Link>
          </p>
        )}
      </div>
    </main>
  )
}
