import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApi } from '../../lib/useApi'
import { api, errorData, errorMessage } from '../../lib/api'
import { useRealtime } from '../../realtime/RealtimeContext'
import { combineIso, nowWib, fmtDateTimeShort, fmtEnd } from '../../lib/time'
import { useToast } from '../../components/Toast'
import { Alert, EmptyState, Field, PageLoader, Spinner } from '../../components/ui'

/** T-090 — Blokir unit untuk rentang waktu tertentu (servis / pemakaian pribadi) (F3.11). */
export default function BlockPage() {
  const toast = useToast()
  const { version } = useRealtime()
  const { data: opts, loading } = useApi('/admin/options')
  const blocks = useApi('/admin/bookings', {
    params: { source: 'block', status: 'BLOKIR', sort: 'start_asc', page_size: 100 },
    refreshKey: version,
  })
  const today = nowWib().format('YYYY-MM-DD')
  const [form, setForm] = useState({ unit: '', startDate: today, startTime: '06:00', endDate: today, endTime: '23:59', notes: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function submit(e) {
    e.preventDefault()
    if (!form.unit) return setError({ message: 'Pilih unit dulu' })
    setBusy(true)
    setError(null)
    try {
      await api.post('/admin/bookings', {
        type: 'block',
        camera_unit_id: Number(form.unit),
        start_at: combineIso(form.startDate, form.startTime),
        end_at: combineIso(form.endDate, form.endTime),
        notes: form.notes.trim() || null,
      })
      toast.success('Unit diblokir')
      setForm((f) => ({ ...f, notes: '' }))
      blocks.reload({ silent: true })
    } catch (err) {
      setError({ message: errorMessage(err), data: errorData(err) })
    } finally {
      setBusy(false)
    }
  }

  async function unblock(b) {
    if (!window.confirm(`Hapus blokir ${b.unit_code}?`)) return
    try {
      await api.patch(`/admin/bookings/${b.id}/status`, { action: 'cancel' })
      toast.success('Blokir dihapus')
      blocks.reload({ silent: true })
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  if (loading || !opts) return <PageLoader />
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="font-display text-2xl">Blokir unit</h1>
        <p className="text-sm text-muted">Unit yang diblokir tidak bisa dipesan pada rentang waktu tersebut.</p>
      </div>

      <form onSubmit={submit} className="card space-y-3 p-4">
        <Field label="Unit" htmlFor="bl-unit">
          <select id="bl-unit" className="input" value={form.unit} onChange={set('unit')}>
            <option value="">Pilih unit…</option>
            {opts.models.map((m) => (
              <optgroup key={m.id} label={m.name}>
                {opts.units
                  .filter((u) => u.camera_model_id === m.id && u.status === 'active')
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.unit_code}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Mulai">
            <input type="date" className="input" value={form.startDate} onChange={set('startDate')} aria-label="Tanggal mulai" />
          </Field>
          <Field label="&nbsp;">
            <input type="time" className="input" value={form.startTime} onChange={set('startTime')} aria-label="Jam mulai" />
          </Field>
          <Field label="Selesai">
            <input type="date" className="input" value={form.endDate} onChange={set('endDate')} aria-label="Tanggal selesai" />
          </Field>
          <Field label="&nbsp;">
            <input type="time" className="input" value={form.endTime} onChange={set('endTime')} aria-label="Jam selesai" />
          </Field>
        </div>
        <Field label="Alasan" htmlFor="bl-notes">
          <input id="bl-notes" className="input" placeholder="mis. servis lensa" maxLength={255} value={form.notes} onChange={set('notes')} />
        </Field>
        {error && (
          <Alert tone="error" title={error.message}>
            {error.data?.details?.conflicts?.length > 0 && (
              <ul className="mt-1 list-disc pl-5">
                {error.data.details.conflicts.map((c) => (
                  <li key={c.id}>
                    <Link to={`/admin/booking/${c.id}`} className="underline">
                      {c.booking_code}
                    </Link>{' '}
                    {c.customer_name ? `· ${c.customer_name} ` : ''}· {fmtDateTimeShort(c.start_at)}
                  </li>
                ))}
              </ul>
            )}
          </Alert>
        )}
        <button className="btn-dark" disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />} Blokir unit
        </button>
      </form>

      <section>
        <h2 className="mb-2 font-semibold">Blokir aktif</h2>
        {blocks.loading && !blocks.data ? (
          <PageLoader />
        ) : !blocks.data?.items.length ? (
          <EmptyState title="Tidak ada blokir aktif" />
        ) : (
          <ul className="space-y-2">
            {blocks.data.items.map((b) => (
              <li key={b.id} className="card flex flex-wrap items-center justify-between gap-3 p-3">
                <div className="text-sm">
                  <p className="font-medium">
                    {b.unit_code} <span className="text-muted">· {b.model_name}</span>
                  </p>
                  <p className="text-ink-soft">
                    {fmtDateTimeShort(b.start_at)} → {fmtEnd(b.end_at)}
                  </p>
                  {b.notes && <p className="text-xs text-muted">{b.notes}</p>}
                </div>
                <button className="btn-outline btn-sm" onClick={() => unblock(b)}>
                  Hapus blokir
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
