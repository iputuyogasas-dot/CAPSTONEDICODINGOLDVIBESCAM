import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApi } from '../../lib/useApi'
import { api, errorMessage } from '../../lib/api'
import { fmtDateTimeShort } from '../../lib/time'
import { useToast } from '../../components/Toast'
import { Alert, Field, Modal, PageLoader, Spinner } from '../../components/ui'

const STATUS = { active: 'Aktif', maintenance: 'Servis', inactive: 'Nonaktif' }
const STATUS_CLS = { active: 'bg-ok-soft text-ok', maintenance: 'bg-warn-soft text-warn', inactive: 'bg-line text-muted' }

/** T-093 — Kelola unit fisik (owner). */
export default function UnitsPage() {
  const toast = useToast()
  const units = useApi('/admin/units')
  const opts = useApi('/admin/options')
  const [editing, setEditing] = useState(null)
  const [warning, setWarning] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (units.loading || opts.loading) return <PageLoader />
  if (units.error) return <Alert tone="error">{errorMessage(units.error)}</Alert>

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const body = {
      unit_code: editing.unit_code,
      color: editing.color || null,
      condition_note: editing.condition_note || null,
      status: editing.status,
    }
    try {
      if (editing.id) {
        const res = await api.patch(`/admin/units/${editing.id}`, body)
        if (res.data.affected_bookings?.length) setWarning({ unit: res.data.unit, bookings: res.data.affected_bookings })
        toast.success('Unit disimpan')
      } else {
        await api.post('/admin/units', { ...body, camera_model_id: Number(editing.camera_model_id) })
        toast.success('Unit ditambahkan')
      }
      setEditing(null)
      units.reload({ silent: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove(u) {
    if (!window.confirm(`Hapus unit ${u.unit_code}?`)) return
    try {
      await api.delete(`/admin/units/${u.id}`)
      toast.success('Unit dihapus')
      units.reload({ silent: true })
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const models = opts.data?.models ?? []
  const setField = (k) => (e) => setEditing({ ...editing, [k]: e.target.value })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl">Unit kamera</h1>
        <button
          className="btn-primary"
          onClick={() => {
            setError('')
            setEditing({ camera_model_id: models[0]?.id ?? '', unit_code: '', color: '', condition_note: '', status: 'active' })
          }}
        >
          + Tambah unit
        </button>
      </div>
      <p className="text-sm text-muted">Hanya unit berstatus aktif yang dipilih sistem saat pemesanan.</p>

      {warning && (
        <Alert tone="warn" title={`${warning.unit.unit_code} masih punya ${warning.bookings.length} booking ke depan`}>
          <ul className="mt-1 list-disc pl-5">
            {warning.bookings.map((b) => (
              <li key={b.id}>
                <Link className="underline" to={`/admin/booking/${b.id}`}>
                  {b.booking_code}
                </Link>{' '}
                · {fmtDateTimeShort(b.start_at)}
              </li>
            ))}
          </ul>
          <p className="mt-1">Pindahkan booking tersebut ke unit lain atau hubungi customer.</p>
          <button className="mt-1 underline" onClick={() => setWarning(null)}>
            Tutup
          </button>
        </Alert>
      )}

      <div className="card divide-y divide-line">
        {units.data.items.map((u) => (
          <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="font-mono text-sm font-semibold">{u.unit_code}</p>
              <p className="text-xs text-muted">
                {u.model_name}
                {u.color ? ` · ${u.color}` : ''}
                {u.condition_note ? ` · ${u.condition_note}` : ''} · {u.booking_count} booking
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`chip ${STATUS_CLS[u.status]}`}>{STATUS[u.status]}</span>
              <button
                className="btn-outline btn-sm"
                onClick={() => {
                  setError('')
                  setEditing({ ...u, color: u.color ?? '', condition_note: u.condition_note ?? '' })
                }}
              >
                Ubah
              </button>
              {u.booking_count === 0 && (
                <button className="btn-ghost btn-sm text-bad" onClick={() => remove(u)}>
                  Hapus
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => !busy && setEditing(null)}
        title={editing?.id ? `Ubah ${editing.unit_code}` : 'Tambah unit'}
      >
        {editing && (
          <form onSubmit={save} className="space-y-3">
            {!editing.id && (
              <Field label="Model kamera">
                <select className="input" value={editing.camera_model_id} onChange={setField('camera_model_id')}>
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Kode unit">
              <input className="input uppercase" required value={editing.unit_code} onChange={setField('unit_code')} />
            </Field>
            <Field label="Warna (info internal)">
              <input className="input" value={editing.color} onChange={setField('color')} />
            </Field>
            <Field label="Catatan kondisi">
              <input className="input" value={editing.condition_note} onChange={setField('condition_note')} />
            </Field>
            <Field label="Status">
              <select className="input" value={editing.status} onChange={setField('status')}>
                {Object.entries(STATUS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            {error && <Alert tone="error">{error}</Alert>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                Batal
              </button>
              <button className="btn-primary" disabled={busy}>
                {busy && <Spinner className="h-4 w-4" />} Simpan
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
