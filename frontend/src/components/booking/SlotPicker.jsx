import { useState } from 'react'
import { useApi } from '../../lib/useApi'
import { useAvailabilityChanged } from '../../realtime/publicSocket'
import { errorMessage } from '../../lib/api'
import { todayStr, fmtTime, fmtDate, fmtEnd } from '../../lib/time'
import { Alert, Spinner } from '../ui'

const REASON = { booked: 'Terisi', outside_hours: 'Di luar jam', past: 'Lewat' }

/**
 * T-056 jadwal ketersediaan + T-059 pemilih jam ambil.
 * Grid slot per 30 menit untuk tanggal terpilih, langsung dari /cameras/:id/slots.
 */
export default function SlotPicker({ cameraId, qty24, qty6, date, onDateChange, value, onChange, refreshKey }) {
  const enabled = qty24 + qty6 > 0 && date
  // T-100 — slot ikut ter-update saat orang lain memesan kamera ini
  const [live, setLive] = useState(0)
  useAvailabilityChanged(() => setLive((v) => v + 1), cameraId)
  const { data, loading, error } = useApi(enabled ? `/cameras/${cameraId}/slots` : null, {
    params: { date, qty_24h: qty24, qty_6h: qty6 },
    refreshKey: `${refreshKey ?? 0}-${live}`,
  })

  const slots = data?.slots ?? []
  const availableCount = slots.filter((s) => s.available).length
  const selected = slots.find((s) => s.time === value)

  return (
    <div className="space-y-3">
      <div>
        <label className="label" htmlFor="slot-date">
          Tanggal ambil
        </label>
        <input
          id="slot-date"
          type="date"
          className="input"
          min={todayStr()}
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
        />
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="label mb-0">Jam ambil</span>
          {loading && <Spinner className="h-4 w-4 text-muted" />}
          {!loading && data && (
            <span className="text-xs text-muted">
              {availableCount ? `${availableCount} jam tersedia` : 'Tidak ada jam kosong'}
            </span>
          )}
        </div>
        {error && <Alert tone="error">{errorMessage(error)}</Alert>}
        {data && (
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6" role="listbox" aria-label="Pilih jam ambil">
            {slots.map((s) => {
              const active = s.time === value && s.available
              return (
                <button
                  key={s.time}
                  type="button"
                  role="option"
                  aria-selected={active}
                  disabled={!s.available}
                  title={s.available ? `Kembali ${fmtTime(s.end_at)}` : REASON[s.reason]}
                  onClick={() => onChange(s.time)}
                  className={`rounded-lg border px-1 py-2 text-center text-xs tabular-nums transition ${
                    active
                      ? 'border-forest-800 bg-forest-800 text-cream'
                      : s.available
                        ? 'border-line bg-card hover:border-ink-soft'
                        : 'cursor-not-allowed border-transparent bg-paper text-muted line-through decoration-muted/50'
                  }`}
                >
                  {s.time.replace(':', '.')}
                </button>
              )
            })}
          </div>
        )}
        {data && !availableCount && (
          <p className="mt-2 text-sm text-ink-soft">Coba tanggal lain atau ganti paket.</p>
        )}
      </div>

      {selected && !selected.available && (
        <Alert tone="warn">
          Jam {selected.time.replace(':', '.')} sudah tidak tersedia ({REASON[selected.reason].toLowerCase()}). Pilih
          jam lain.
        </Alert>
      )}

      {selected && selected.available && (
        <div className="rounded-xl bg-paper px-3 py-2 text-sm">
          <p>
            Ambil: <strong>{fmtDate(selected.start_at)} · {fmtTime(selected.start_at)} WIB</strong>
          </p>
          <p>
            Kembali: <strong>{fmtEnd(selected.end_at)} WIB</strong>
          </p>
        </div>
      )}
    </div>
  )
}
