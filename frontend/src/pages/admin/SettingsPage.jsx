import { useEffect, useState } from 'react'
import { useApi } from '../../lib/useApi'
import { api, errorMessage } from '../../lib/api'
import { invalidateMeta } from '../../lib/meta'
import { useToast } from '../../components/Toast'
import { Alert, Field, PageLoader, Spinner } from '../../components/ui'
import { LocationMap } from '../../components/Location'
import { locationFrom } from '../../lib/location'

function SettingsForm({ initial }) {
  const toast = useToast()
  const [f, setF] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await api.put('/admin/settings', {
        buffer_minutes: Number(f.buffer_minutes),
        open_time: f.open_time,
        close_time: f.close_time,
        slot_interval_minutes: Number(f.slot_interval_minutes),
        max_unpaid_per_phone: Number(f.max_unpaid_per_phone),
        max_duration_hours: Number(f.max_duration_hours),
        bank_info: f.bank_info,
        location_name: f.location_name ?? '',
        location_address: f.location_address ?? '',
        location_note: f.location_note ?? '',
        location_maps_url: f.location_maps_url ?? '',
      })
      setF(res.data.settings)
      invalidateMeta()
      toast.success('Pengaturan disimpan')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">Jadwal sewa</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Jam buka" hint="Jam ambil & kembali paling awal">
            <input className="input" type="time" required value={f.open_time} onChange={set('open_time')} />
          </Field>
          <Field label="Jam tutup" hint="Tulis 24:00 untuk tengah malam">
            <input
              className="input"
              required
              pattern="([01]\d|2[0-4]):[0-5]\d"
              placeholder="24:00"
              value={f.close_time}
              onChange={set('close_time')}
            />
          </Field>
          <Field label="Jeda antar sewa (menit)" hint="Waktu minimal antara kembali dan sewa berikutnya pada unit yang sama">
            <input className="input" type="number" min="0" max="1440" required value={f.buffer_minutes} onChange={set('buffer_minutes')} />
          </Field>
          <Field label="Interval pilihan jam ambil">
            <select className="input" value={f.slot_interval_minutes} onChange={set('slot_interval_minutes')}>
              <option value={15}>15 menit</option>
              <option value={30}>30 menit</option>
              <option value={60}>60 menit</option>
            </select>
          </Field>
          <Field label="Maks. booking belum dibayar per nomor WA">
            <input className="input" type="number" min="1" max="20" required value={f.max_unpaid_per_phone} onChange={set('max_unpaid_per_phone')} />
          </Field>
          <Field label="Maks. durasi sewa (jam)">
            <input className="input" type="number" min="6" max="720" required value={f.max_duration_hours} onChange={set('max_duration_hours')} />
          </Field>
        </div>
      </section>
      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">Instruksi pembayaran</h2>
        <Field label="Info rekening" hint="Ditampilkan ke customer setelah memesan">
          <textarea className="input min-h-24" required maxLength={500} value={f.bank_info} onChange={set('bank_info')} />
        </Field>
      </section>
      <LocationFields f={f} set={set} />
      {error && <Alert tone="error">{error}</Alert>}
      <button className="btn-dark" disabled={busy}>
        {busy && <Spinner className="h-4 w-4" />} Simpan pengaturan
      </button>
    </form>
  )
}

/** Lokasi ambil & kembali kamera. Pratinjau peta ikut berubah saat alamat/link diisi. */
function LocationFields({ f, set }) {
  const loc = locationFrom(f)
  // Peta pratinjau baru dimuat ulang 0,8 detik setelah berhenti mengetik
  const [mapLoc, setMapLoc] = useState(loc)
  useEffect(() => {
    const t = setTimeout(() => setMapLoc(locationFrom(f)), 800)
    return () => clearTimeout(t)
  }, [f])
  return (
    <section className="card space-y-3 p-4">
      <div>
        <h2 className="font-semibold">Lokasi penyewaan</h2>
        <p className="text-xs text-muted">
          Tempat customer mengambil & mengembalikan kamera. Tampil di beranda (dengan peta), footer, form sewa, dan
          halaman pesanan. Kosongkan alamat untuk menyembunyikan lokasi dari website.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nama tempat">
          <input className="input" maxLength={100} placeholder="mis. Oldvibescam Studio" value={f.location_name ?? ''} onChange={set('location_name')} />
        </Field>
        <Field label="Link Google Maps (opsional)" hint="Buka Google Maps → Bagikan → Salin link">
          <input
            className="input"
            type="url"
            maxLength={500}
            placeholder="https://maps.app.goo.gl/…"
            value={f.location_maps_url ?? ''}
            onChange={set('location_maps_url')}
          />
        </Field>
      </div>
      <Field label="Alamat lengkap">
        <textarea
          className="input min-h-20"
          maxLength={300}
          placeholder="Jalan, nomor, kelurahan, kecamatan, kota"
          value={f.location_address ?? ''}
          onChange={set('location_address')}
        />
      </Field>
      <Field label="Patokan (opsional)">
        <input className="input" maxLength={200} placeholder="mis. Rumah pagar hijau, sebelah warung" value={f.location_note ?? ''} onChange={set('location_note')} />
      </Field>
      {loc.has && (
        <div className="space-y-2">
          <p className="label">Pratinjau peta</p>
          <LocationMap loc={mapLoc} className="h-64" />
          <p className="text-xs text-muted">
            Kalau titik di peta kurang tepat, isi link Google Maps versi panjang (yang berisi koordinat @lat,lng).{' '}
            <a href={loc.mapsUrl} target="_blank" rel="noreferrer" className="underline">
              Cek link
            </a>
          </p>
        </div>
      )}
    </section>
  )
}

/** T-094 — Pengaturan (owner). */
export default function SettingsPage() {
  const { data, error, loading } = useApi('/admin/settings')
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="font-display text-2xl">Pengaturan</h1>
        <p className="text-sm text-muted">Zona waktu: WIB (Asia/Jakarta).</p>
      </div>
      {loading ? <PageLoader /> : error ? <Alert tone="error">{errorMessage(error)}</Alert> : <SettingsForm initial={data.settings} />}
    </div>
  )
}
