import { Link } from 'react-router-dom'
import { StatusBadge } from '../ui'
import { rupiah, durationLabel, SOURCE_LABEL } from '../../lib/format'
import { fmtDateTimeShort, fmtTime, toWib } from '../../lib/time'

function Range({ b }) {
  const s = toWib(b.start_at)
  const e = toWib(b.end_at)
  const sameDay = s.format('YYYY-MM-DD') === e.subtract(1, 'minute').format('YYYY-MM-DD')
  return (
    <span className="tabular-nums">
      {fmtDateTimeShort(b.start_at)} → {sameDay ? (e.hour() === 0 && e.minute() === 0 ? '24.00' : fmtTime(e)) : fmtDateTimeShort(b.end_at)}
    </span>
  )
}

/** Daftar booking responsif: kartu di HP, tabel di desktop. */
export default function BookingList({ items, showUnit = true }) {
  return (
    <>
      <ul className="space-y-2 md:hidden">
        {items.map((b) => (
          <li key={b.id}>
            <Link to={`/admin/booking/${b.id}`} className="card block p-3 active:bg-paper">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{b.source === 'block' ? 'Blokir unit' : b.customer_name}</p>
                  <p className="font-mono text-xs text-muted">{b.booking_code}</p>
                </div>
                <StatusBadge status={b.status} late={b.is_late} />
              </div>
              <p className="mt-2 text-sm">
                {b.model_name}
                {showUnit && <span className="text-muted"> · {b.unit_code}</span>}
              </p>
              <p className="text-sm text-ink-soft">
                <Range b={b} />
              </p>
              {b.is_unpaid_past_pickup && (
                <p className="mt-1 text-xs font-medium text-bad">Belum bayar & sudah lewat jam ambil</p>
              )}
            </Link>
          </li>
        ))}
      </ul>

      <div className="card hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Kode</th>
              <th className="px-4 py-3 font-medium">Penyewa</th>
              <th className="px-4 py-3 font-medium">Kamera</th>
              <th className="px-4 py-3 font-medium">Jadwal</th>
              <th className="px-4 py-3 font-medium">Total</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((b) => (
              <tr key={b.id} className="hover:bg-paper/60">
                <td className="px-4 py-3">
                  <Link to={`/admin/booking/${b.id}`} className="font-mono text-xs font-semibold hover:text-accent">
                    {b.booking_code}
                  </Link>
                  <p className="text-xs text-muted">{SOURCE_LABEL[b.source]}</p>
                </td>
                <td className="px-4 py-3">
                  {b.source === 'block' ? <span className="text-muted">{b.notes || 'Blokir unit'}</span> : b.customer_name}
                </td>
                <td className="px-4 py-3">
                  {b.model_name}
                  {showUnit && <p className="text-xs text-muted">{b.unit_code}</p>}
                </td>
                <td className="px-4 py-3">
                  <Range b={b} />
                  {b.source !== 'block' && <p className="text-xs text-muted">{durationLabel(b.qty_24h, b.qty_6h)}</p>}
                </td>
                <td className="px-4 py-3 tabular-nums">{b.source === 'block' ? '-' : rupiah(b.total_price)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={b.status} late={b.is_late} />
                  {b.is_unpaid_past_pickup && <p className="mt-1 text-xs text-bad">Lewat jam ambil</p>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
