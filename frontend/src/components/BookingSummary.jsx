import { StatusBadge } from './ui'
import { durationLabel, rupiah } from '../lib/format'
import { fmtDateTime, fmtEnd } from '../lib/time'

/** Ringkasan pesanan untuk customer (halaman sukses & cek status). */
export default function BookingSummary({ booking }) {
  const rows = [
    ['Kamera', booking.camera.name],
    ['Durasi', durationLabel(booking.qty_24h, booking.qty_6h)],
    ['Ambil', fmtDateTime(booking.start_at)],
    ['Kembali', `${fmtEnd(booking.end_at)} WIB`],
    ['Penyewa', booking.customer_name],
    ['WhatsApp', booking.customer_phone_masked],
  ]
  return (
    <div className="card divide-y divide-line">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <span className="font-mono text-sm font-semibold">{booking.booking_code}</span>
        <StatusBadge status={booking.status} />
      </div>
      <dl className="divide-y divide-line">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right">{v}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 px-4 py-3">
          <dt className="text-sm text-muted">Total</dt>
          <dd className="font-display text-xl">{rupiah(booking.total_price)}</dd>
        </div>
      </dl>
    </div>
  )
}
