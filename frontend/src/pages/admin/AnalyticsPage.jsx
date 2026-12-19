/**
 * T-143 — Analitik booking (owner). Insight dari tim DS: tren bulanan, kamera terlaris,
 * hari ramai, komposisi paket, dan jarak pemesanan. Data: GET /api/admin/dashboard/analytics.
 *
 * Grafik satu seri (satu warna aksen, tanpa legenda), batang tipis dengan ujung membulat,
 * tooltip saat hover/fokus, dan tabel untuk tren bulanan.
 * Tab "Dasbor tim DS" (?sumber=ds) menyematkan dasbor Streamlit tim DS (oldvibescam-dashboard/).
 */
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApi } from '../../lib/useApi'
import { errorMessage } from '../../lib/api'
import { rupiah } from '../../lib/format'
import { dayjs } from '../../lib/time'
import { Alert, EmptyState, PageLoader } from '../../components/ui'
import DsDashboard from '../../components/admin/DsDashboard'

const RANGES = [3, 6, 12]
const pct = (x) => `${Math.round(x * 100)}%`
/** Rp65.325.000 -> "Rp65,3 jt", Rp45.000 -> "Rp45 rb" (untuk sumbu & ringkasan). */
function rupiahCompact(n) {
  const fmt = (x) => x.toLocaleString('id-ID', { maximumFractionDigits: 1 })
  if (n >= 1_000_000) return `Rp${fmt(n / 1_000_000)} jt`
  if (n >= 1_000) return `Rp${fmt(n / 1_000)} rb`
  return rupiah(n)
}
const monthLabel = (m) => dayjs(`${m}-01`).format('MMM YY')

function Tile({ label, value, hint }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  )
}

function Panel({ title, subtitle, action, children }) {
  return (
    <section className="card p-4">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Kolom vertikal satu seri dengan tooltip. items: [{ key, label, value, tip }] */
function ColumnChart({ items, format = (v) => v, height = 180, highlightMax = true }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(...items.map((i) => i.value), 0) || 1
  const maxKey = items.reduce((a, b) => (b.value > a.value ? b : a), items[0])?.key
  const ticks = [1, 0.5, 0]

  return (
    <div>
      <div className="relative flex gap-2" style={{ height }}>
        {/* Sumbu & grid tipis */}
        <div className="pointer-events-none absolute inset-0">
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${t * 100}%` }}>
              <span className="absolute -top-2.5 left-0 bg-card pr-1 text-[10px] tabular-nums text-muted">
                {t ? format(Math.round(max * t)) : ''}
              </span>
            </div>
          ))}
        </div>
        <div className="relative ml-12 flex flex-1 items-end gap-0.5">
          {items.map((it) => {
            const h = (it.value / max) * 100
            const active = hover === it.key
            return (
              <button
                key={it.key}
                type="button"
                className="group relative flex h-full flex-1 items-end justify-center outline-none"
                onMouseEnter={() => setHover(it.key)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(it.key)}
                onBlur={() => setHover(null)}
                aria-label={`${it.label}: ${it.tip ?? format(it.value)}`}
              >
                <span
                  className={`w-full max-w-10 rounded-t-[4px] bg-accent transition-opacity ${
                    hover && !active ? 'opacity-40' : ''
                  } group-focus-visible:ring-2 group-focus-visible:ring-ink`}
                  style={{ height: `${Math.max(h, it.value ? 1.5 : 0)}%` }}
                />
                {highlightMax && it.key === maxKey && it.value > 0 && !hover && (
                  <span
                    className="absolute text-[10px] font-semibold tabular-nums text-ink"
                    style={{ bottom: `calc(${h}% + 4px)` }}
                  >
                    {format(it.value)}
                  </span>
                )}
                {active && (
                  <span
                    className="pointer-events-none absolute z-10 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-paper shadow-lg"
                    style={{ bottom: `calc(${h}% + 8px)` }}
                    role="tooltip"
                  >
                    <span className="block font-semibold">{it.label}</span>
                    {it.tip ?? format(it.value)}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
      <div className="ml-12 mt-1.5 flex gap-0.5">
        {items.map((it) => (
          <span key={it.key} className="flex-1 truncate text-center text-[10px] text-muted">
            {it.short ?? it.label}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Batang horizontal (peringkat) dengan label nilai di ujung. items: [{ key, label, value, valueLabel, tip }] */
function BarList({ items }) {
  const max = Math.max(...items.map((i) => i.value), 0) || 1
  return (
    <ul className="space-y-2.5">
      {items.map((it) => (
        <li
          key={it.key}
          title={it.tip}
          className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 text-sm sm:grid-cols-[minmax(0,12rem)_1fr]"
        >
          <span className="truncate text-ink-soft">{it.label}</span>
          <span className="flex items-center gap-2">
            <span
              className="h-3 rounded-r-[4px] bg-accent"
              style={{ width: `${Math.max((it.value / max) * 85, it.value ? 1 : 0)}%` }}
            />
            <span className="shrink-0 text-xs tabular-nums text-ink">{it.valueLabel}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

const SOURCES = [
  { value: 'sistem', label: 'Data sistem' },
  { value: 'ds', label: 'Dasbor tim DS' },
]

export default function AnalyticsPage() {
  const [params, setParams] = useSearchParams()
  const source = params.get('sumber') === 'ds' ? 'ds' : 'sistem'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl">Analitik</h1>
        <div className="flex rounded-xl border border-line bg-card p-0.5" role="tablist" aria-label="Sumber analitik">
          {SOURCES.map((s) => (
            <button
              key={s.value}
              role="tab"
              aria-selected={source === s.value}
              className={`rounded-lg px-3 py-1.5 text-sm ${source === s.value ? 'bg-forest-800 text-cream' : 'text-ink-soft'}`}
              onClick={() => setParams(s.value === 'ds' ? { sumber: 'ds' } : {}, { replace: true })}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
      {source === 'ds' ? <DsDashboard /> : <SystemAnalytics />}
    </div>
  )
}

function SystemAnalytics() {
  const [months, setMonths] = useState(12)
  const [metric, setMetric] = useState('revenue')
  const [showTable, setShowTable] = useState(false)
  const { data, error, loading } = useApi('/admin/dashboard/analytics', { params: { months } })

  if (loading && !data) return <PageLoader />
  if (error) return <Alert tone="error">{errorMessage(error)}</Alert>
  const t = data.totals

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-sm text-muted">
          {dayjs(data.range.from).format('D MMM YYYY')} – {dayjs(data.range.to).format('D MMM YYYY')} · berdasarkan
          tanggal ambil
        </p>
      </div>
      <div className="flex rounded-xl border border-line bg-card p-0.5" role="group" aria-label="Rentang waktu">
        {RANGES.map((r) => (
          <button
            key={r}
            className={`rounded-lg px-3 py-1.5 text-sm ${months === r ? 'bg-forest-800 text-cream' : 'text-ink-soft'}`}
            onClick={() => setMonths(r)}
            aria-pressed={months === r}
          >
            {r} bulan
          </button>
        ))}
      </div>
    </div>
  )

  if (!t.bookings) {
    return (
      <div className="space-y-6">
        {header}
        <EmptyState title="Belum ada booking di rentang ini">
          Untuk demo, jalankan <code>npm run demo:import-ds</code> di backend untuk mengimpor riwayat booking dari data
          tim DS.
        </EmptyState>
      </div>
    )
  }

  const monthly = data.monthly.map((m) => ({
    key: m.month,
    label: dayjs(`${m.month}-01`).format('MMMM YYYY'),
    short: monthLabel(m.month),
    value: metric === 'revenue' ? m.revenue : m.realized,
    tip: `${rupiah(m.revenue)} · ${m.realized} booking`,
  }))
  const busiest = data.by_weekday.reduce((a, b) => (b.bookings > a.bookings ? b : a))
  const totalPkg = data.by_package.reduce((s, p) => s + p.bookings, 0) || 1
  const totalLead = data.lead_time.reduce((s, p) => s + p.bookings, 0) || 1

  return (
    <div className="space-y-6">
      {header}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Pendapatan" value={rupiahCompact(t.revenue)} hint={`${t.realized} booking terealisasi`} />
        <Tile
          label="Rata-rata per booking"
          value={rupiah(t.avg_order_value)}
          hint={t.avg_duration_hours ? `durasi rata-rata ${t.avg_duration_hours} jam` : null}
        />
        <Tile label="Customer unik" value={t.customers} hint="berdasarkan nomor WhatsApp" />
        <Tile
          label="Dibatalkan"
          value={pct(t.cancel_rate)}
          hint={`${t.cancelled} dari ${t.bookings} booking${t.rejected_or_expired ? ` · ${t.rejected_or_expired} ditolak/kedaluwarsa` : ''}`}
        />
      </div>

      <Panel
        title={metric === 'revenue' ? 'Pendapatan per bulan' : 'Booking terealisasi per bulan'}
        subtitle="Booking dikonfirmasi, sedang disewa, dan selesai"
        action={
          <div className="flex gap-2">
            <div className="flex rounded-lg border border-line p-0.5 text-xs" role="group" aria-label="Ukuran">
              {[
                ['revenue', 'Pendapatan'],
                ['count', 'Jumlah'],
              ].map(([k, l]) => (
                <button
                  key={k}
                  className={`rounded-md px-2.5 py-1 ${metric === k ? 'bg-forest-800 text-cream' : ''}`}
                  onClick={() => setMetric(k)}
                  aria-pressed={metric === k}
                >
                  {l}
                </button>
              ))}
            </div>
            <button className="btn-ghost btn-sm" onClick={() => setShowTable((v) => !v)} aria-expanded={showTable}>
              {showTable ? 'Sembunyikan tabel' : 'Lihat tabel'}
            </button>
          </div>
        }
      >
        <ColumnChart items={monthly} format={metric === 'revenue' ? rupiahCompact : (v) => v} />
        {showTable && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted">
                <tr>
                  <th className="py-1.5 font-medium">Bulan</th>
                  <th className="py-1.5 text-right font-medium">Booking</th>
                  <th className="py-1.5 text-right font-medium">Terealisasi</th>
                  <th className="py-1.5 text-right font-medium">Pendapatan</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {data.monthly.map((m) => (
                  <tr key={m.month} className="border-t border-line">
                    <td className="py-1.5">{dayjs(`${m.month}-01`).format('MMMM YYYY')}</td>
                    <td className="py-1.5 text-right">{m.bookings}</td>
                    <td className="py-1.5 text-right">{m.realized}</td>
                    <td className="py-1.5 text-right">{rupiah(m.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Kamera paling sering disewa" subtitle="Pangsa dari booking terealisasi">
          <BarList
            items={data.by_camera.map((c) => ({
              key: c.camera_model_id,
              label: c.name,
              value: c.bookings,
              valueLabel: `${c.bookings} · ${pct(c.share)}`,
              tip: `${c.name}: ${c.bookings} booking, ${rupiah(c.revenue)}`,
            }))}
          />
        </Panel>

        <Panel
          title="Hari ambil paling ramai"
          subtitle={`Paling ramai: ${busiest.label}. Siapkan unit & karyawan lebih awal.`}
        >
          <ColumnChart
            items={data.by_weekday.map((d) => ({
              key: d.weekday,
              label: d.label,
              short: d.label.slice(0, 3),
              value: d.bookings,
              tip: `${d.bookings} booking`,
            }))}
            height={160}
          />
        </Panel>

        <Panel title="Paket sewa" subtitle="Durasi yang dipilih customer">
          <BarList
            items={data.by_package.map((p) => ({
              key: p.key,
              label: p.label,
              value: p.bookings,
              valueLabel: `${p.bookings} · ${pct(p.bookings / totalPkg)}`,
            }))}
          />
        </Panel>

        <Panel
          title="Jarak pemesanan"
          subtitle={
            t.avg_lead_days !== null
              ? `Rata-rata ${t.avg_lead_days} hari sebelum tanggal ambil`
              : 'Selisih tanggal pesan dan tanggal ambil'
          }
        >
          <BarList
            items={data.lead_time.map((p) => ({
              key: p.key,
              label: p.label,
              value: p.bookings,
              valueLabel: `${p.bookings} · ${pct(p.bookings / totalLead)}`,
            }))}
          />
        </Panel>
      </div>
    </div>
  )
}
