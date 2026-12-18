import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import DurationPicker from './DurationPicker'
import SlotPicker from './SlotPicker'
import { api, errorData, errorMessage } from '../../lib/api'
import { combineIso, fmtDate, fmtTime, nowWib } from '../../lib/time'
import { computePrice } from '../../lib/pricing'
import { rupiah } from '../../lib/format'
import { normalizePhone } from '../../lib/phone'
import { Alert, Field, Spinner } from '../ui'
import { useLocationInfo } from '../../lib/location'

/**
 * T-058..T-063 — Alur pemesanan di halaman detail kamera.
 * `initial` dari query string: { date, time, qty_24h, qty_6h } (prefill T-063).
 */
export default function BookingPanel({ camera, initial }) {
  const loc = useLocationInfo()
  const navigate = useNavigate()
  const has24 = camera.packages.some((p) => p.code === '24h')
  const has6 = camera.packages.some((p) => p.code === '6h')

  const initQty24 = Number(initial.qty_24h ?? (has24 ? 1 : 0))
  const initQty6 = has6 ? Number(initial.qty_6h ?? 0) : 0
  const [qty24, setQty24] = useState(initQty24 + initQty6 > 0 ? initQty24 : has24 ? 1 : 0)
  const [qty6, setQty6] = useState(initQty24 + initQty6 > 0 ? initQty6 : has24 ? 0 : 1)
  const [date, setDate] = useState(initial.date || nowWib().add(1, 'day').format('YYYY-MM-DD'))
  const [time, setTime] = useState(initial.time || '')
  const [form, setForm] = useState({ name: '', phone: '', notes: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const price = computePrice(qty24, qty6, camera.packages)

  function setDuration({ qty24: a, qty6: b }) {
    setQty24(a)
    setQty6(b)
    setTime('')
    setError(null)
  }

  function pickSuggestion(s) {
    setDate(s.date)
    setTime(s.time)
    setError(null)
  }

  async function onSubmit(e) {
    e.preventDefault()
    const errs = {}
    if (form.name.trim().length < 2) errs.name = 'Nama minimal 2 huruf'
    if (!normalizePhone(form.phone)) errs.phone = 'Nomor WhatsApp tidak valid (contoh: 081234567890)'
    if (!time) errs.time = 'Pilih jam ambil dulu'
    setFieldErrors(errs)
    if (Object.keys(errs).length) return

    setSubmitting(true)
    setError(null)
    try {
      const res = await api.post('/bookings', {
        camera_model_id: camera.id,
        qty_24h: qty24,
        qty_6h: qty6,
        start_at: combineIso(date, time),
        customer_name: form.name.trim(),
        customer_phone: form.phone.trim(),
        notes: form.notes.trim() || null,
      })
      navigate(`/pesanan/${res.data.booking.booking_code}`, { state: { booking: res.data.booking } })
    } catch (err) {
      setError({ message: errorMessage(err), data: errorData(err), status: err.response?.status })
      setRefreshKey((k) => k + 1)
    } finally {
      setSubmitting(false)
    }
  }

  const suggestions = error?.data?.code === 'SLOT_UNAVAILABLE' ? error.data.details : null

  return (
    <form onSubmit={onSubmit} className="card space-y-6 p-5" noValidate>
      <section>
        <h2 className="mb-3 font-semibold">1. Durasi sewa</h2>
        <DurationPicker packages={camera.packages} qty24={qty24} qty6={qty6} onChange={setDuration} />
      </section>

      <section>
        <h2 className="mb-3 font-semibold">2. Jadwal ambil</h2>
        <SlotPicker
          cameraId={camera.id}
          qty24={qty24}
          qty6={qty6}
          date={date}
          onDateChange={(d) => {
            setDate(d)
            setTime('')
          }}
          value={time}
          onChange={(t) => {
            setTime(t)
            setFieldErrors((f) => ({ ...f, time: undefined }))
          }}
          refreshKey={refreshKey}
        />
        {fieldErrors.time && <p className="field-error">{fieldErrors.time}</p>}
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">3. Data penyewa</h2>
        <Field label="Nama" error={fieldErrors.name} htmlFor="b-name">
          <input
            id="b-name"
            className="input"
            autoComplete="name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </Field>
        <Field
          label="Nomor WhatsApp"
          error={fieldErrors.phone}
          hint="Dipakai admin untuk konfirmasi, dan 4 digit terakhirnya untuk cek status."
          htmlFor="b-phone"
        >
          <input
            id="b-phone"
            className="input"
            inputMode="tel"
            autoComplete="tel"
            placeholder="08xxxxxxxxxx"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </Field>
        <Field label="Catatan (opsional)" htmlFor="b-notes">
          <textarea
            id="b-notes"
            className="input min-h-20"
            maxLength={500}
            placeholder="mis. untuk wisuda, ambil bareng teman"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </Field>
      </section>

      {error && (
        <Alert tone={error.status === 409 ? 'warn' : 'error'} title={error.message}>
          {suggestions && (
            <div className="mt-2 space-y-3 text-ink">
              {suggestions.suggested_slots?.length > 0 && (
                <div>
                  <p className="text-sm">Jam terdekat yang masih kosong:</p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {suggestions.suggested_slots.map((s) => (
                      <button
                        key={s.start_at}
                        type="button"
                        className="btn-outline btn-sm"
                        onClick={() => pickSuggestion(s)}
                      >
                        {s.date === date ? '' : `${fmtDate(s.start_at)} `}
                        {fmtTime(s.start_at)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {suggestions.alternative_models?.length > 0 && (
                <div>
                  <p className="text-sm">Atau kamera lain yang kosong di jam ini:</p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {suggestions.alternative_models.map((m) => (
                      <Link
                        key={m.camera_model_id}
                        className="btn-outline btn-sm"
                        to={`/kamera/${m.camera_model_id}?date=${date}&time=${time}&qty_24h=${qty24}&qty_6h=${qty6}`}
                      >
                        {m.name} · {rupiah(m.total_price)}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Alert>
      )}

      <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-muted">Total bayar</p>
          <p className="font-display text-2xl">{rupiah(price.total)}</p>
        </div>
        <button type="submit" className="btn-primary sm:min-w-48" disabled={submitting}>
          {submitting && <Spinner className="h-4 w-4" />} Ajukan pesanan
        </button>
      </div>
      <p className="text-xs text-muted">
        Pembayaran via transfer. Pesanan yang belum dibayar sampai pukul 23.59 WIB di hari pengambilan otomatis
        batal. Saat ambil kamera, bawa jaminan identitas asli.
        {loc.has && (
          <>
            {' '}
            Ambil & kembali di{' '}
            <a href={loc.mapsUrl} target="_blank" rel="noreferrer" className="font-medium text-ink underline">
              {loc.name}, {loc.short}
            </a>
            .
          </>
        )}
      </p>
    </form>
  )
}
