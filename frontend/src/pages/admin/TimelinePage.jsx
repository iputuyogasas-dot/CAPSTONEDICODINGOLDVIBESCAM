import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApi } from '../../lib/useApi'
import { errorMessage } from '../../lib/api'
import { useRealtime } from '../../realtime/RealtimeContext'
import { STATUS_LABEL } from '../../lib/format'
import { toWib, nowWib, dateWib } from '../../lib/time'
import { Alert, PageLoader } from '../../components/ui'

const EVENT_STYLE = {
  MENUNGGU_PEMBAYARAN: 'bg-warn-soft border-warn text-warn',
  DIKONFIRMASI: 'bg-info-soft border-info text-info',
  SEDANG_DISEWA: 'bg-accent-soft border-accent text-accent-dark',
  SELESAI: 'bg-ok-soft border-ok/60 text-ok opacity-70',
  BLOKIR: 'bg-ink border-ink text-paper',
}
const LEGEND = ['MENUNGGU_PEMBAYARAN', 'DIKONFIRMASI', 'SEDANG_DISEWA', 'SELESAI', 'BLOKIR']
const BUFFER_BG = {
  backgroundImage: 'repeating-linear-gradient(135deg, rgba(122,111,102,.25) 0 4px, transparent 4px 8px)',
}

/** Label jam blok; bila melewati hari, tampilkan tanggal juga (mis. "4/12 16.00 → 5/12 22.00"). */
function eventRange(ev) {
  const s = toWib(ev.start)
  const e = toWib(ev.end)
  if (s.format('YYYY-MM-DD') === e.subtract(1, 'minute').format('YYYY-MM-DD')) {
    return `${s.format('HH.mm')}–${e.hour() === 0 && e.minute() === 0 ? '24.00' : e.format('HH.mm')}`
  }
  return `${s.format('D/M HH.mm')} → ${e.format('D/M HH.mm')}`
}

const toMin = (hm) => Number(hm.split(':')[0]) * 60 + Number(hm.split(':')[1] || 0)

/**
 * Potong event ke segmen-segmen hari (tiap segmen = jam buka–tutup satu hari).
 * @returns [{ left%, width% }] relatif terhadap lebar total timeline
 */
function eventPieces(ev, days, openMin, closeMin) {
  const s = toWib(ev.start).valueOf()
  const e = toWib(ev.end).valueOf()
  const span = closeMin - openMin
  const pieces = []
  days.forEach((day, i) => {
    const segStart = day.add(openMin, 'minute').valueOf()
    const segEnd = day.add(closeMin, 'minute').valueOf()
    const a = Math.max(s, segStart)
    const b = Math.min(e, segEnd)
    if (b <= a) return
    const offset = (a - segStart) / 60000 / span
    const width = (b - a) / 60000 / span
    pieces.push({ left: ((i + offset) / days.length) * 100, width: (width / days.length) * 100 })
  })
  return pieces
}

/** T-091 — Timeline jadwal per unit, skala 06.00–24.00, harian & mingguan (F3.6). */
export default function TimelinePage() {
  const navigate = useNavigate()
  const { version } = useRealtime()
  const [view, setView] = useState('day')
  const [anchor, setAnchor] = useState(nowWib().format('YYYY-MM-DD'))

  const days = useMemo(() => {
    const a = dateWib(anchor)
    const start = view === 'day' ? a : a.subtract((a.day() + 6) % 7, 'day')
    return Array.from({ length: view === 'day' ? 1 : 7 }, (_, i) => start.startOf('day').add(i, 'day'))
  }, [view, anchor])

  const from = days[0].format('YYYY-MM-DD')
  const to = days[days.length - 1].format('YYYY-MM-DD')
  const { data, error, loading } = useApi('/admin/schedule', { params: { from, to }, refreshKey: version })

  const open = toMin(data?.open_time ?? '06:00')
  const close = toMin(data?.close_time ?? '24:00')
  const hours = []
  for (let m = open; m < close; m += 60) hours.push(m / 60)

  const segWidth = view === 'day' ? Math.max(hours.length * 56, 0) : 168
  const totalWidth = segWidth * days.length

  function shift(dir) {
    setAnchor(dateWib(anchor).add(dir * (view === 'day' ? 1 : 7), 'day').format('YYYY-MM-DD'))
  }

  const now = nowWib()
  const nowPiece = eventPieces({ start: now, end: now.add(1, 'minute') }, days, open, close)[0]

  const title =
    view === 'day'
      ? days[0].format('dddd, D MMMM YYYY')
      : `${days[0].format('D MMM')} – ${days[6].format('D MMM YYYY')}`

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl">Timeline unit</h1>
        <div className="flex rounded-xl border border-line bg-card p-1">
          {[
            ['day', 'Harian'],
            ['week', 'Mingguan'],
          ].map(([v, l]) => (
            <button
              key={v}
              className={`rounded-lg px-3 py-1.5 text-sm ${view === v ? 'bg-forest-800 text-cream' : 'text-ink-soft'}`}
              onClick={() => setView(v)}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-outline btn-sm" onClick={() => shift(-1)} aria-label="Sebelumnya">
          ←
        </button>
        <button className="btn-outline btn-sm" onClick={() => setAnchor(nowWib().format('YYYY-MM-DD'))}>
          Hari ini
        </button>
        <button className="btn-outline btn-sm" onClick={() => shift(1)} aria-label="Berikutnya">
          →
        </button>
        <input
          type="date"
          className="input w-auto py-1.5"
          value={anchor}
          onChange={(e) => e.target.value && setAnchor(e.target.value)}
          aria-label="Pilih tanggal"
        />
        <span className="text-sm font-medium capitalize">{title}</span>
      </div>

      <div className="flex flex-wrap gap-3 text-xs">
        {LEGEND.map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded border ${EVENT_STYLE[s]}`} /> {STATUS_LABEL[s]}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-line" style={BUFFER_BG} /> Jeda {data?.buffer_minutes ?? 60} menit
        </span>
      </div>

      {error && <Alert tone="error">{errorMessage(error)}</Alert>}
      {loading && !data ? (
        <PageLoader />
      ) : data ? (
        <div className="card overflow-hidden">
          <div className="flex">
            {/* Kolom label unit (sticky) */}
            <div className="w-28 shrink-0 border-r border-line bg-card sm:w-40">
              <div className="h-12 border-b border-line" />
              {data.resources.map((r) => (
                <div key={r.id} className="flex h-14 flex-col justify-center border-b border-line px-3 last:border-b-0">
                  <p className="truncate text-xs font-semibold">{r.unit_code}</p>
                  <p className="truncate text-[11px] text-muted">
                    {r.model_name}
                    {r.status !== 'active' ? ` · ${r.status}` : ''}
                  </p>
                </div>
              ))}
            </div>

            <div className="min-w-0 flex-1 overflow-x-auto">
              <div style={{ width: totalWidth }} className="relative">
                {/* Header jam / hari */}
                <div className="flex h-12 border-b border-line">
                  {days.map((d) => (
                    <div key={d.valueOf()} style={{ width: segWidth }} className="relative border-r border-line last:border-r-0">
                      {view === 'week' && (
                        <p className="px-2 pt-1 text-[11px] font-semibold capitalize">{d.format('ddd D/M')}</p>
                      )}
                      <div className={`absolute inset-x-0 ${view === 'week' ? 'bottom-0.5' : 'bottom-2'} flex`}>
                        {hours.map((h, i) =>
                          view === 'day' || i % 6 === 0 ? (
                            <span
                              key={h}
                              className="absolute -translate-x-1/2 text-[10px] tabular-nums text-muted first:translate-x-0"
                              style={{ left: `${(i / hours.length) * 100}%` }}
                            >
                              {String(h).padStart(2, '0')}
                            </span>
                          ) : null,
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Baris unit */}
                {data.resources.map((r) => (
                  <div key={r.id} className="relative h-14 border-b border-line last:border-b-0">
                    {/* Garis jam */}
                    <div className="absolute inset-0 flex">
                      {days.map((d) => (
                        <div key={d.valueOf()} style={{ width: segWidth }} className="flex border-r border-line last:border-r-0">
                          {hours.map((h, i) => (
                            <div
                              key={h}
                              className={`flex-1 ${i > 0 ? (view === 'day' || i % 6 === 0 ? 'border-l border-line/70' : '') : ''}`}
                            />
                          ))}
                        </div>
                      ))}
                    </div>

                    {data.events
                      .filter((ev) => ev.resource_id === r.id)
                      .flatMap((ev) =>
                        eventPieces(ev, days, open, close).map((p, i) =>
                          ev.kind === 'buffer' ? (
                            <div
                              key={`${ev.id}-${i}`}
                              className="absolute inset-y-3 rounded-sm"
                              style={{ left: `${p.left}%`, width: `${p.width}%`, ...BUFFER_BG }}
                              title={`Jeda ${toWib(ev.start).format('HH.mm')}–${toWib(ev.end).format('HH.mm')}`}
                            />
                          ) : (
                            <button
                              key={`${ev.id}-${i}`}
                              onClick={() => navigate(`/admin/booking/${ev.booking_id}`)}
                              className={`absolute inset-y-2 overflow-hidden rounded-md border px-1.5 text-left text-[11px] leading-tight transition hover:z-10 hover:shadow ${
                                EVENT_STYLE[ev.status] ?? 'bg-line'
                              } ${ev.is_late ? 'ring-2 ring-bad' : ''}`}
                              style={{ left: `${p.left}%`, width: `max(${p.width}%, 6px)` }}
                              title={`${ev.booking_code} · ${ev.title} · ${STATUS_LABEL[ev.status]}\n${toWib(ev.start).format('DD/MM HH.mm')} → ${toWib(ev.end).format('DD/MM HH.mm')}${ev.is_late ? '\nTERLAMBAT' : ''}`}
                            >
                              <span className="block truncate font-semibold">{ev.title}</span>
                              <span className="block truncate opacity-80">
                                {eventRange(ev)}
                              </span>
                            </button>
                          ),
                        ),
                      )}
                  </div>
                ))}

                {nowPiece && (
                  <div
                    className="pointer-events-none absolute bottom-0 top-12 w-0.5 bg-bad"
                    style={{ left: `${nowPiece.left}%` }}
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
      <p className="text-xs text-muted">
        Klik blok untuk membuka detail booking. Geser ke samping untuk melihat jam lain. Zona waktu WIB.
      </p>
    </div>
  )
}

