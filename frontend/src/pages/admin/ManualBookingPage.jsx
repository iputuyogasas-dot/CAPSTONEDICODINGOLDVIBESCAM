import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApi } from '../../lib/useApi'
import { api, errorData, errorMessage } from '../../lib/api'
import { normalizePhone } from '../../lib/phone'
import { combineIso, nowWib, fmtTime, fmtDate } from '../../lib/time'
import { computePrice } from '../../lib/pricing'
import { rupiah } from '../../lib/format'
import { useToast } from '../../components/Toast'
import DurationPicker from '../../components/booking/DurationPicker'
import SlotPicker from '../../components/booking/SlotPicker'
import { Alert, Field, PageLoader, Spinner } from '../../components/ui'

/** T-089 — Booking manual (pesanan dari WA/IG), aturan bentrok sama (F3.8). */
export default function ManualBookingPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { data: opts, loading } = useApi('/admin/options')
  const [modelId, setModelId] = useState('')
  const [unitId, setUnitId] = useState('')
  const [qty, setQty] = useState({ qty24: 1, qty6: 0 })
  const [date, setDate] = useState(nowWib().format('YYYY-MM-DD'))
  const [time, setTime] = useState('')
  const [manualTime, setManualTime] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '', notes: '', status: 'DIKONFIRMASI' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  if (loading || !opts) return <PageLoader />

  const models = opts.models.filter((m) => m.is_active)
  const model = models.find((m) => String(m.id) === String(modelId))
  const units = opts.units.filter((u) => String(u.camera_model_id) === String(modelId) && u.status === 'active')
  const price = model ? computePrice(qty.qty24, qty.qty6, model.packages) : null

  function selectModel(id) {
    setModelId(id)
    setUnitId('')
    setTime('')
    const m = models.find((x) => String(x.id) === String(id))
    const has24 = m?.packages.some((p) => p.code === '24h')
    setQty({ qty24: has24 ? 1 : 0, qty6: has24 ? 0 : 1 })
  }

  async function submit(e) {
    e.preventDefault()
    const errs = {}
    if (!model) errs.model = 'Pilih kamera'
    if (!time) errs.time = 'Pilih jam ambil'
    if (form.name.trim().length < 2) errs.name = 'Nama minimal 2 huruf'
    if (!normalizePhone(form.phone)) errs.phone = 'Nomor WhatsApp tidak valid'
    setErrors(errs)
    if (Object.keys(errs).length) return

    setBusy(true)
    setError(null)
    try {
      const res = await api.post('/admin/bookings', {
        type: 'booking',
        camera_model_id: Number(modelId),
        camera_unit_id: unitId ? Number(unitId) : null,
        qty_24h: qty.qty24,
        qty_6h: qty.qty6,
        start_at: combineIso(date, time),
        customer_name: form.name.trim(),
        customer_phone: form.phone.trim(),
        notes: form.notes.trim() || null,
        status: form.status,
      })
      toast.success(`Booking ${res.data.booking.booking_code} dibuat di ${res.data.booking.unit_code}`)
      navigate(`/admin/booking/${res.data.booking.id}`)
    } catch (err) {
      setError({ message: errorMessage(err), data: errorData(err) })
    } finally {
      setBusy(false)
    }
  }

  const suggestions = error?.data?.code === 'SLOT_UNAVAILABLE' ? error.data.details : null

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl space-y-4" noValidate>
      <div>
        <h1 className="font-display text-2xl">Booking manual</h1>
        <p className="text-sm text-muted">Untuk pesanan dari WhatsApp / Instagram. Cek bentrok sama seperti booking website.</p>
      </div>

      <section className="card space-y-4 p-4">
        <Field label="Kamera" error={errors.model} htmlFor="m-model">
          <select id="m-model" className="input" value={modelId} onChange={(e) => selectModel(e.target.value)}>
            <option value="">Pilih kamera…</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
        {model && units.length > 1 && (
          <Field label="Unit" hint="Kosongkan agar sistem memilih unit yang kosong." htmlFor="m-unit">
            <select id="m-unit" className="input" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
              <option value="">Otomatis</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.unit_code}
                  {u.color ? ` (${u.color})` : ''}
                </option>
              ))}
            </select>
          </Field>
        )}
        {model && (
          <DurationPicker
            packages={model.packages}
            qty24={qty.qty24}
            qty6={qty.qty6}
            onChange={(v) => {
              setQty(v)
              setTime('')
            }}
          />
        )}
      </section>

      {model && (
        <section className="card space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Jadwal ambil</h2>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={manualTime}
                onChange={(e) => {
                  setManualTime(e.target.checked)
                  setTime('')
                }}
              />
              Isi jam manual
            </label>
          </div>
          {manualTime ? (
            <div className="grid grid-cols-2 gap-2">
              <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Tanggal ambil" />
              <input
                type="time"
                className="input"
                step={1800}
                value={time}
                onChange={(e) => setTime(e.target.value)}
                aria-label="Jam ambil"
              />
              <p className="col-span-2 text-xs text-muted">
                Untuk mencatat pelanggan yang datang langsung (jam boleh sudah lewat). Kelipatan 30 menit.
              </p>
            </div>
          ) : (
            <SlotPicker
              cameraId={model.id}
              qty24={qty.qty24}
              qty6={qty.qty6}
              date={date}
              onDateChange={(d) => {
                setDate(d)
                setTime('')
              }}
              value={time}
              onChange={setTime}
            />
          )}
          {errors.time && <p className="field-error">{errors.time}</p>}
        </section>
      )}

      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">Data penyewa</h2>
        <Field label="Nama" error={errors.name} htmlFor="m-name">
          <input id="m-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Nomor WhatsApp" error={errors.phone} htmlFor="m-phone">
          <input
            id="m-phone"
            className="input"
            inputMode="tel"
            placeholder="08xxxxxxxxxx"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </Field>
        <Field label="Catatan" htmlFor="m-notes">
          <textarea id="m-notes" className="input min-h-16" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </Field>
        <fieldset>
          <legend className="label">Status awal</legend>
          <div className="flex flex-wrap gap-2">
            {[
              ['DIKONFIRMASI', 'Sudah bayar (dikonfirmasi)'],
              ['MENUNGGU_PEMBAYARAN', 'Belum bayar'],
            ].map(([v, l]) => (
              <label
                key={v}
                className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
                  form.status === v ? 'border-ink bg-paper' : 'border-line'
                }`}
              >
                <input type="radio" name="status" checked={form.status === v} onChange={() => setForm({ ...form, status: v })} />
                {l}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      {error && (
        <Alert tone="error" title={error.message}>
          {suggestions?.suggested_slots?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {suggestions.suggested_slots.map((s) => (
                <button
                  key={s.start_at}
                  type="button"
                  className="btn-outline btn-sm text-ink"
                  onClick={() => {
                    setManualTime(false)
                    setDate(s.date)
                    setTime(s.time)
                    setError(null)
                  }}
                >
                  {fmtDate(s.start_at)} {fmtTime(s.start_at)}
                </button>
              ))}
            </div>
          )}
        </Alert>
      )}

      <div className="card flex items-center justify-between gap-3 p-4">
        <div>
          <p className="text-xs text-muted">Total</p>
          <p className="font-display text-xl">{price ? rupiah(price.total) : '-'}</p>
        </div>
        <button className="btn-primary" disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />} Simpan booking
        </button>
      </div>
    </form>
  )
}
