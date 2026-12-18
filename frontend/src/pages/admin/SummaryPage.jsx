import { Link } from 'react-router-dom'
import { useApi } from '../../lib/useApi'
import { errorMessage } from '../../lib/api'
import { useRealtime } from '../../realtime/RealtimeContext'
import { fmtDate, fmtTime, fmtDateTimeShort, nowWib } from '../../lib/time'
import { Alert, PageLoader, StatusBadge } from '../../components/ui'

function Stat({ label, value, tone = 'default', to }) {
  const toneCls = {
    default: 'bg-card',
    warn: value ? 'bg-warn-soft text-warn' : 'bg-card',
    bad: value ? 'bg-bad-soft text-bad' : 'bg-card',
    ok: 'bg-ok-soft text-ok',
  }[tone]
  const body = (
    <div className={`rounded-xl border border-line p-4 ${toneCls}`}>
      <p className="text-xs opacity-80">{label}</p>
      <p className="mt-1 font-display text-3xl tabular-nums">{value}</p>
    </div>
  )
  return to ? (
    <Link to={to} className="block transition hover:-translate-y-0.5">
      {body}
    </Link>
  ) : (
    body
  )
}

function MiniList({ title, items, empty, render }) {
  return (
    <section className="card">
      <h2 className="border-b border-line px-4 py-3 text-sm font-semibold">
        {title} <span className="text-muted">({items.length})</span>
      </h2>
      {items.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted">{empty}</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((b) => (
            <li key={b.id}>
              <Link to={`/admin/booking/${b.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-paper/60">
                {render(b)}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** T-087 — Ringkasan hari ini (F3.2). */
export default function SummaryPage() {
  const { version } = useRealtime()
  const { data, error, loading } = useApi('/admin/dashboard/summary', { refreshKey: version })

  if (loading && !data) return <PageLoader />
  if (error) return <Alert tone="error">{errorMessage(error)}</Alert>
  const c = data.counts

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl">Ringkasan hari ini</h1>
        <p className="text-sm text-muted">{fmtDate(nowWib())}</p>
      </div>

      {(c.late_returns > 0 || c.unpaid_past_pickup > 0) && (
        <div className="space-y-3">
          {data.late_returns.map((b) => (
            <Alert key={b.id} tone="error" title={`Terlambat kembali: ${b.booking_code}`}>
              <p>
                {b.customer_name} · {b.model_name} ({b.unit_code}) · seharusnya kembali {fmtDateTimeShort(b.end_at)} (
                {Math.floor(b.late_minutes / 60)} jam {b.late_minutes % 60} menit lalu)
              </p>
              {b.next_booking && (
                <p className="mt-1">
                  Booking berikutnya di unit ini: <strong>{b.next_booking.booking_code}</strong> ({b.next_booking.customer_name},{' '}
                  {fmtDateTimeShort(b.next_booking.start_at)})
                </p>
              )}
              <Link to={`/admin/booking/${b.id}`} className="mt-2 inline-block font-semibold underline">
                Perpanjang / pindah unit
              </Link>
            </Alert>
          ))}
          {data.unpaid_past_pickup.length > 0 && (
            <Alert tone="warn" title={`${data.unpaid_past_pickup.length} booking belum dibayar padahal sudah lewat jam ambil`}>
              <ul className="mt-1 space-y-1">
                {data.unpaid_past_pickup.map((b) => (
                  <li key={b.id}>
                    <Link to={`/admin/booking/${b.id}`} className="underline">
                      {b.booking_code}
                    </Link>{' '}
                    · {b.customer_name} · {b.model_name} · ambil {fmtTime(b.start_at)}
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-xs">Tolak untuk melepas slot, atau konfirmasi bila sudah bayar.</p>
            </Alert>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Booking baru hari ini" value={c.new_today} to="/admin/booking?sort=created_desc" />
        <Stat label="Menunggu pembayaran" value={c.awaiting_payment} tone="warn" to="/admin/booking?status=MENUNGGU_PEMBAYARAN" />
        <Stat label="Ambil hari ini" value={c.pickups_today} />
        <Stat label="Kembali hari ini" value={c.returns_today} />
        <Stat label="Unit tersedia sekarang" value={`${c.units_available_now}/${c.units_total}`} />
        <Stat label="Sedang disewa" value={c.active_rentals} to="/admin/booking?status=SEDANG_DISEWA" />
        <Stat label="Terlambat kembali" value={c.late_returns} tone="bad" to="/admin/booking?flag=late" />
        <Stat label="Belum bayar, lewat jam ambil" value={c.unpaid_past_pickup} tone="bad" to="/admin/booking?flag=unpaid_past_pickup" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <MiniList
          title="Jadwal ambil hari ini"
          items={data.pickups_today}
          empty="Tidak ada jadwal ambil hari ini."
          render={(b) => (
            <>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {fmtTime(b.start_at)} · {b.customer_name}
                </p>
                <p className="text-xs text-muted">
                  {b.model_name} · {b.unit_code}
                </p>
              </div>
              <StatusBadge status={b.status} />
            </>
          )}
        />
        <MiniList
          title="Jadwal kembali hari ini"
          items={data.returns_today}
          empty="Tidak ada jadwal kembali hari ini."
          render={(b) => (
            <>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {fmtTime(b.end_at)} · {b.customer_name}
                </p>
                <p className="text-xs text-muted">
                  {b.model_name} · {b.unit_code}
                </p>
              </div>
              <StatusBadge status={b.status} late={b.is_late} />
            </>
          )}
        />
        <MiniList
          title="Booking baru hari ini"
          items={data.new_today}
          empty="Belum ada booking baru hari ini."
          render={(b) => (
            <>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{b.customer_name}</p>
                <p className="text-xs text-muted">
                  {b.booking_code} · {b.model_name} · ambil {fmtDateTimeShort(b.start_at)}
                </p>
              </div>
              <StatusBadge status={b.status} />
            </>
          )}
        />
        <section className="card">
          <h2 className="border-b border-line px-4 py-3 text-sm font-semibold">Unit tersedia sekarang</h2>
          <div className="flex flex-wrap gap-2 p-4">
            {data.units_available_now.length === 0 && <p className="text-sm text-muted">Semua unit sedang dipakai.</p>}
            {data.units_available_now.map((u) => (
              <span key={u.id} className="chip bg-ok-soft text-ok" title={u.model_name}>
                {u.unit_code}
              </span>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
