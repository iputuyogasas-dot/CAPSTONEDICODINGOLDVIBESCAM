import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApi } from '../../lib/useApi'
import { errorMessage } from '../../lib/api'
import { useRealtime } from '../../realtime/RealtimeContext'
import { STATUS_LABEL } from '../../lib/format'
import BookingList from '../../components/admin/BookingList'
import { Alert, EmptyState, PageLoader } from '../../components/ui'

const STATUS_OPTIONS = ['', ...Object.keys(STATUS_LABEL)]
const FLAG_LABEL = { late: 'Terlambat kembali', unpaid_past_pickup: 'Belum bayar & lewat jam ambil' }

/** T-085 — Daftar booking dengan filter status, tanggal, pencarian (F3.3). */
export default function BookingsPage() {
  const [sp, setSp] = useSearchParams()
  const { version } = useRealtime()
  const [q, setQ] = useState(sp.get('q') ?? '')

  const filters = {
    status: sp.get('status') ?? '',
    date_from: sp.get('date_from') ?? '',
    date_to: sp.get('date_to') ?? '',
    q: sp.get('q') ?? '',
    flag: sp.get('flag') ?? '',
    sort: sp.get('sort') ?? 'start_desc',
    page: Number(sp.get('page') ?? 1),
  }

  function update(patch) {
    const next = new URLSearchParams(sp)
    for (const [k, v] of Object.entries({ page: '', ...patch })) {
      if (v === '' || v === null || v === undefined) next.delete(k)
      else next.set(k, String(v))
    }
    setSp(next, { replace: true })
  }

  useEffect(() => {
    const t = setTimeout(() => q !== filters.q && update({ q: q.trim() }), 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  const params = useMemo(() => {
    const p = { sort: filters.sort, page: filters.page, page_size: 20, include_blocks: filters.status === 'BLOKIR' }
    for (const k of ['status', 'date_from', 'date_to', 'q', 'flag']) if (filters[k]) p[k] = filters[k]
    return p
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp])

  const { data, error, loading } = useApi('/admin/bookings', { params, refreshKey: version })

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl">Booking</h1>

      <div className="card grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <input
          type="search"
          className="input"
          placeholder="Cari kode, nama, atau nomor WA"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Cari booking"
        />
        <select className="input" value={filters.status} onChange={(e) => update({ status: e.target.value, flag: '' })} aria-label="Status">
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s ? STATUS_LABEL[s] : 'Semua status'}
            </option>
          ))}
        </select>
        <input
          type="date"
          className="input"
          value={filters.date_from}
          onChange={(e) => update({ date_from: e.target.value })}
          aria-label="Dari tanggal"
          title="Dari tanggal"
        />
        <input
          type="date"
          className="input"
          value={filters.date_to}
          onChange={(e) => update({ date_to: e.target.value })}
          aria-label="Sampai tanggal"
          title="Sampai tanggal"
        />
        <select className="input" value={filters.sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Urutkan">
          <option value="start_desc">Jam ambil terbaru</option>
          <option value="start_asc">Jam ambil terdekat</option>
          <option value="created_desc">Baru dibuat</option>
        </select>
      </div>

      {filters.flag && (
        <div className="flex items-center gap-2 text-sm">
          <span className="chip bg-bad-soft text-bad">{FLAG_LABEL[filters.flag]}</span>
          <button className="text-muted underline" onClick={() => update({ flag: '' })}>
            hapus filter
          </button>
        </div>
      )}

      {loading && !data ? (
        <PageLoader />
      ) : error ? (
        <Alert tone="error">{errorMessage(error)}</Alert>
      ) : data.items.length === 0 ? (
        <EmptyState title="Tidak ada booking">Coba ubah filter atau kata kunci.</EmptyState>
      ) : (
        <>
          <p className="text-sm text-muted">{data.total} booking</p>
          <BookingList items={data.items} />
          {data.total_pages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <button className="btn-outline btn-sm" disabled={data.page <= 1} onClick={() => update({ page: data.page - 1 })}>
                ← Sebelumnya
              </button>
              <span className="text-sm text-muted">
                {data.page} / {data.total_pages}
              </span>
              <button
                className="btn-outline btn-sm"
                disabled={data.page >= data.total_pages}
                onClick={() => update({ page: data.page + 1 })}
              >
                Berikutnya →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
