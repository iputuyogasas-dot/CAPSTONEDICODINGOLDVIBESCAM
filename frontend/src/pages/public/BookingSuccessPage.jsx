import { useState } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import BookingSummary from '../../components/BookingSummary'
import { Alert } from '../../components/ui'
import { LocationCard } from '../../components/Location'
import { fmtDateTime } from '../../lib/time'

/** T-061 — halaman sukses setelah pesan. */
export default function BookingSuccessPage() {
  const { code } = useParams()
  const { state } = useLocation()
  const [copied, setCopied] = useState(false)
  const booking = state?.booking

  // Dibuka ulang tanpa state (mis. refresh) -> arahkan ke cek status
  if (!booking || booking.booking_code !== code) return <Navigate to={`/cek-status?code=${code}`} replace />

  async function copy() {
    try {
      await navigator.clipboard.writeText(booking.booking_code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard tidak tersedia */
    }
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <div className="text-center">
        <p className="text-4xl" aria-hidden="true">
          ✓
        </p>
        <h1 className="mt-2 font-display text-display-lg">Pesanan diterima</h1>
        <p className="mt-1 text-sm text-ink-soft">Simpan kode booking ini untuk cek status.</p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-line bg-card px-4 py-2">
          <span className="font-mono text-lg font-semibold">{booking.booking_code}</span>
          <button className="btn-ghost btn-sm" onClick={copy}>
            {copied ? 'Tersalin' : 'Salin'}
          </button>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        <Alert tone="warn" title={`Bayar sebelum ${fmtDateTime(booking.expires_at)}`}>
          Pesanan yang belum dibayar sampai batas ini otomatis dibatalkan dan jadwalnya dilepas.
        </Alert>

        <div className="card p-4">
          <h2 className="font-semibold">Instruksi transfer</h2>
          <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{booking.payment_instructions}</p>
          <p className="mt-2 text-sm text-ink-soft">
            Setelah transfer, kirim bukti ke admin via WhatsApp dengan menyebut kode{' '}
            <strong>{booking.booking_code}</strong>. Admin akan mengonfirmasi pesananmu.
          </p>
        </div>

        <Alert tone="info" title="Jangan lupa jaminan">
          {booking.deposit_reminder}
        </Alert>

        <LocationCard title="Ambil kamera di" />

        <BookingSummary booking={booking} />

        <div className="flex flex-col gap-2 sm:flex-row">
          <Link to={`/cek-status?code=${booking.booking_code}`} className="btn-dark flex-1">
            Cek status pesanan
          </Link>
          <Link to="/kamera" className="btn-outline flex-1">
            Kembali ke katalog
          </Link>
        </div>
      </div>
    </main>
  )
}
