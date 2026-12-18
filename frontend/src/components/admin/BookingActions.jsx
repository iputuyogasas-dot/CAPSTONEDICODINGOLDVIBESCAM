import { useState } from 'react'
import { api, errorMessage } from '../../lib/api'
import { DEPOSIT_LABEL } from '../../lib/format'
import { fmtEnd, toWib, combineIso } from '../../lib/time'
import { useToast } from '../Toast'
import { Alert, Modal, Spinner } from '../ui'

const ACTION_META = {
  confirm: { label: 'Konfirmasi bayar', cls: 'btn-primary', confirm: 'Pembayaran sudah diterima?' },
  pickup: { label: 'Tandai diambil', cls: 'btn-primary' },
  complete: { label: 'Tandai selesai', cls: 'btn-primary', confirm: 'Kamera sudah dikembalikan dan dicek?' },
  reject: { label: 'Tolak', cls: 'btn-outline', confirm: 'Tolak pesanan ini? Slot akan dilepas.', danger: true },
  cancel: { label: 'Batalkan', cls: 'btn-outline', confirm: 'Batalkan booking ini? Slot akan dilepas.', danger: true },
}

/** T-086 — Tombol aksi status sesuai status saat ini + modal jaminan (F3.5). */
export function StatusActions({ booking, onDone }) {
  const toast = useToast()
  const [pending, setPending] = useState(null)
  const [deposit, setDeposit] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const actions = booking.allowed_actions
  if (!actions.length) return null

  async function run(action, extra = {}) {
    setBusy(true)
    setError('')
    try {
      const res = await api.patch(`/admin/bookings/${booking.id}/status`, { action, ...extra })
      toast.success(`${ACTION_META[action].label}: ${booking.booking_code}`)
      setPending(null)
      setDeposit('')
      onDone?.(res.data.booking)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const label = (a) => (booking.source === 'block' && a === 'cancel' ? 'Hapus blokir' : ACTION_META[a].label)

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <button
            key={a}
            className={`${ACTION_META[a].cls} ${ACTION_META[a].danger ? 'text-bad' : ''}`}
            onClick={() => {
              setError('')
              setPending(a)
            }}
          >
            {label(a)}
          </button>
        ))}
      </div>

      <Modal
        open={Boolean(pending)}
        onClose={() => !busy && setPending(null)}
        title={pending ? label(pending) : ''}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setPending(null)} disabled={busy}>
              Batal
            </button>
            <button
              className={ACTION_META[pending]?.danger ? 'btn-danger' : 'btn-primary'}
              disabled={busy || (pending === 'pickup' && !deposit)}
              onClick={() => run(pending, pending === 'pickup' ? { deposit_type: deposit } : {})}
            >
              {busy && <Spinner className="h-4 w-4" />} Ya, {pending ? label(pending).toLowerCase() : ''}
            </button>
          </>
        }
      >
        <p className="text-sm">
          <span className="font-mono font-semibold">{booking.booking_code}</span> · {booking.customer_name ?? booking.unit_code}
        </p>
        {pending === 'pickup' ? (
          <fieldset className="mt-4">
            <legend className="label">Jaminan yang diterima</legend>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(DEPOSIT_LABEL).map(([v, l]) => (
                <label
                  key={v}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm ${
                    deposit === v ? 'border-ink bg-paper' : 'border-line'
                  }`}
                >
                  <input type="radio" name="deposit" value={v} checked={deposit === v} onChange={() => setDeposit(v)} />
                  {l}
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">Cukup pilih jenisnya. Nomor & foto identitas tidak dicatat.</p>
          </fieldset>
        ) : (
          <p className="mt-2 text-sm text-ink-soft">{ACTION_META[pending]?.confirm}</p>
        )}
        {error && <Alert tone="error" className="mt-3">{error}</Alert>}
      </Modal>
    </>
  )
}

/** T-088 — Perpanjang jam kembali. */
export function ExtendModal({ booking, open, onClose, onDone }) {
  const toast = useToast()
  const end = toWib(booking.end_at)
  const [mode, setMode] = useState('hours')
  const [hours, setHours] = useState(1)
  const [date, setDate] = useState(end.format('YYYY-MM-DD'))
  const [time, setTime] = useState(end.add(1, 'hour').format('HH:mm'))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const newEnd = mode === 'hours' ? end.add(hours, 'hour') : toWib(combineIso(date, time))

  async function submit() {
    setBusy(true)
    setError('')
    try {
      const body = mode === 'hours' ? { extra_hours: hours } : { end_at: combineIso(date, time) }
      const res = await api.patch(`/admin/bookings/${booking.id}/extend`, body)
      toast.success(`Jam kembali ${booking.booking_code} diperpanjang`)
      onDone?.(res.data.booking)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      title="Perpanjang jam kembali"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose} disabled={busy}>
            Batal
          </button>
          <button className="btn-primary" onClick={submit} disabled={busy}>
            {busy && <Spinner className="h-4 w-4" />} Simpan
          </button>
        </>
      }
    >
      <p className="text-sm text-ink-soft">
        Jam kembali sekarang: <strong>{fmtEnd(booking.end_at)} WIB</strong>. Tidak ada denda yang dihitung.
      </p>
      <div className="mt-4 flex gap-2">
        <button className={mode === 'hours' ? 'btn-dark btn-sm' : 'btn-outline btn-sm'} onClick={() => setMode('hours')}>
          Tambah jam
        </button>
        <button className={mode === 'exact' ? 'btn-dark btn-sm' : 'btn-outline btn-sm'} onClick={() => setMode('exact')}>
          Pilih jam
        </button>
      </div>
      {mode === 'hours' ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {[0.5, 1, 2, 3, 6, 12, 24].map((h) => (
            <button
              key={h}
              className={`chip border px-3 py-1.5 text-sm ${hours === h ? 'border-forest-800 bg-forest-800 text-cream' : 'border-line'}`}
              onClick={() => setHours(h)}
            >
              +{h} jam
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          <input type="time" className="input" step={1800} value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      )}
      {newEnd?.isValid() && (
        <p className="mt-3 text-sm">
          Jam kembali baru: <strong>{fmtEnd(newEnd)} WIB</strong>
        </p>
      )}
      {error && <Alert tone="error" className="mt-3">{error}</Alert>}
    </Modal>
  )
}

/** T-088 — Pindah ke unit lain dari model yang sama (F3.13). */
export function MoveUnitModal({ booking, units, open, onClose, onDone }) {
  const toast = useToast()
  const options = units.filter((u) => u.id !== booking.camera_unit_id)
  const [target, setTarget] = useState(options.find((u) => u.status === 'active')?.id ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit() {
    setBusy(true)
    setError('')
    try {
      const res = await api.patch(`/admin/bookings/${booking.id}/unit`, { camera_unit_id: Number(target) })
      toast.success(`${booking.booking_code} dipindah ke ${res.data.booking.unit_code}`)
      onDone?.(res.data.booking)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      title="Pindah unit"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose} disabled={busy}>
            Batal
          </button>
          <button className="btn-primary" onClick={submit} disabled={busy || !target}>
            {busy && <Spinner className="h-4 w-4" />} Pindahkan
          </button>
        </>
      }
    >
      {options.length === 0 ? (
        <p className="text-sm text-ink-soft">Model ini hanya punya 1 unit, jadi tidak bisa dipindah.</p>
      ) : (
        <>
          <p className="text-sm text-ink-soft">
            Sekarang di <strong>{booking.unit_code}</strong>. Sistem akan mengecek bentrok di unit tujuan.
          </p>
          <div className="mt-3 space-y-2">
            {options.map((u) => (
              <label
                key={u.id}
                className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm ${
                  String(target) === String(u.id) ? 'border-ink bg-paper' : 'border-line'
                } ${u.status !== 'active' ? 'opacity-50' : ''}`}
              >
                <input
                  type="radio"
                  name="unit"
                  value={u.id}
                  disabled={u.status !== 'active'}
                  checked={String(target) === String(u.id)}
                  onChange={() => setTarget(u.id)}
                />
                {u.unit_code}
                {u.color && <span className="text-muted">({u.color})</span>}
                {u.status !== 'active' && <span className="text-xs text-muted">· {u.status}</span>}
              </label>
            ))}
          </div>
        </>
      )}
      {error && <Alert tone="error" className="mt-3">{error}</Alert>}
    </Modal>
  )
}
