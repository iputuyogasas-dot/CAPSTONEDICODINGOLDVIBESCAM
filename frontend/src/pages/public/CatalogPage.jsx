import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApi } from '../../lib/useApi'
import { useMeta, timeOptions } from '../../lib/meta'
import { errorMessage } from '../../lib/api'
import { todayStr, combineIso, fmtRange, nowWib } from '../../lib/time'
import { durationLabel } from '../../lib/format'
import CameraCard from '../../components/CameraCard'
import { useAvailabilityChanged } from '../../realtime/publicSocket'
import { Alert, EmptyState, PageLoader, Stepper } from '../../components/ui'
import Select from '../../components/Select'

const TYPES = [
  { v: '', l: 'Semua' },
  { v: 'mirrorless', l: 'Mirrorless' },
  { v: 'digicam', l: 'Digicam' },
  { v: 'instant', l: 'Kamera instan' },
]

const PRICES = [
  { value: '', label: 'Semua harga' },
  { value: '0-45000', label: 'Maks. Rp45rb' },
  { value: '0-50000', label: 'Maks. Rp50rb' },
  { value: '50001-90000', label: 'Rp50rb – Rp90rb' },
  { value: '90001-', label: 'Di atas Rp90rb' },
]

export default function CatalogPage() {
  const [sp, setSp] = useSearchParams()
  const { settings } = useMeta()
  const times = useMemo(() => timeOptions(settings), [settings])

  const type = sp.get('type') ?? ''
  const price = sp.get('price') ?? ''
  const q = sp.get('q') ?? ''
  const date = sp.get('date') ?? ''
  const time = sp.get('time') ?? ''
  const qty24 = Number(sp.get('qty_24h') ?? 0)
  const qty6 = Number(sp.get('qty_6h') ?? 0)
  const scheduleOn = Boolean(date && time && qty24 + qty6 > 0)

  const [search, setSearch] = useState(q)
  const [showSchedule, setShowSchedule] = useState(scheduleOn)

  function update(patch) {
    const next = new URLSearchParams(sp)
    for (const [k, v] of Object.entries(patch)) {
      if (v === '' || v === null || v === undefined || v === 0) next.delete(k)
      else next.set(k, String(v))
    }
    setSp(next, { replace: true })
  }

  // Debounce pencarian
  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== q) update({ q: search.trim() })
    }, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const params = useMemo(() => {
    const p = {}
    if (type) p.type = type
    if (q) p.q = q
    if (price) {
      const [min, max] = price.split('-')
      if (min) p.min_price = min
      if (max) p.max_price = max
    }
    if (qty24 + qty6 > 0) {
      p.qty_24h = qty24
      p.qty_6h = qty6
    }
    if (scheduleOn) p.start_at = combineIso(date, time)
    return p
  }, [type, q, price, qty24, qty6, scheduleOn, date, time])

  // T-100 — katalog ikut ter-update saat ketersediaan berubah
  const [live, setLive] = useState(0)
  useAvailabilityChanged(() => setLive((v) => v + 1))
  const { data, error, loading } = useApi('/cameras', { params, refreshKey: live })

  // Bawa jadwal yang dipilih ke halaman detail (prefill form pesan)
  const linkSearch = scheduleOn ? `?date=${date}&time=${time}&qty_24h=${qty24}&qty_6h=${qty6}` : ''

  function enableSchedule() {
    setShowSchedule(true)
    const tomorrow = nowWib().add(1, 'day').format('YYYY-MM-DD')
    update({ date: date || tomorrow, time: time || '10:00', qty_24h: qty24 + qty6 > 0 ? qty24 : 1, qty_6h: qty6 })
  }
  function clearSchedule() {
    setShowSchedule(false)
    update({ date: '', time: '', qty_24h: 0, qty_6h: 0 })
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="font-display text-display-lg">Katalog kamera</h1>
      <p className="mt-1 text-sm text-muted">Harga per paket. Paket 6 jam hanya untuk Canon M10 & Fujifilm X-A3.</p>

      <div className="mt-6 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            className="input sm:max-w-xs"
            placeholder="Cari nama atau merek…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Cari kamera"
          />
          <Select
            className="sm:w-52"
            label="Rentang harga"
            value={price}
            onChange={(v) => update({ price: v })}
            options={PRICES}
          />
          {!showSchedule && (
            <button className="btn-outline" onClick={enableSchedule}>
              Cek tanggal & jam
            </button>
          )}
        </div>

        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {TYPES.map((t) => (
            <button
              key={t.v}
              onClick={() => update({ type: t.v })}
              className={`chip shrink-0 border px-3 py-1.5 text-sm ${
                type === t.v ? 'border-forest-800 bg-forest-800 text-cream' : 'border-line bg-card text-ink-soft'
              }`}
            >
              {t.l}
            </button>
          ))}
        </div>

        {showSchedule && (
          <div className="card grid gap-4 p-4 sm:grid-cols-[1fr_1fr_auto_auto_auto] sm:items-end">
            <div>
              <label className="label" htmlFor="f-date">
                Tanggal ambil
              </label>
              <input
                id="f-date"
                type="date"
                className="input"
                min={todayStr()}
                value={date}
                onChange={(e) => update({ date: e.target.value })}
              />
            </div>
            <div>
              <label className="label" htmlFor="f-time">
                Jam ambil
              </label>
              <Select
                id="f-time"
                label="Jam ambil"
                value={time}
                onChange={(v) => update({ time: v })}
                options={times.map((t) => ({ value: t, label: t.replace(':', '.') }))}
              />
            </div>
            <div>
              <span className="label">Paket 24 jam</span>
              <Stepper label="paket 24 jam" value={qty24} onChange={(v) => update({ qty_24h: v })} max={7} />
            </div>
            <div>
              <span className="label">Paket 6 jam</span>
              <Stepper label="paket 6 jam" value={qty6} onChange={(v) => update({ qty_6h: v })} max={4} />
            </div>
            <button className="btn-ghost" onClick={clearSchedule}>
              Hapus jadwal
            </button>
          </div>
        )}
      </div>

      {scheduleOn && data?.schedule && (
        <p className="mt-4 text-sm text-ink-soft">
          Menampilkan kamera yang kosong untuk <strong>{durationLabel(qty24, qty6)}</strong>,{' '}
          {fmtRange(data.schedule.start_at, data.schedule.end_at)}.
        </p>
      )}

      <div className="mt-6">
        {loading && !data ? (
          <PageLoader />
        ) : error ? (
          <Alert tone="error">{errorMessage(error)}</Alert>
        ) : data.items.length === 0 ? (
          <EmptyState title="Tidak ada kamera yang cocok">
            {scheduleOn
              ? 'Semua kamera sudah terpakai di jadwal ini. Coba ganti jam, tanggal, atau paket.'
              : 'Coba ubah kata kunci atau filter.'}
          </EmptyState>
        ) : (
          <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
            {data.items.map((c) => (
              <CameraCard key={c.id} camera={c} linkSearch={linkSearch} />
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
