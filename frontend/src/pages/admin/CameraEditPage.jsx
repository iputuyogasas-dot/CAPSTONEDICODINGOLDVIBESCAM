import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApi } from '../../lib/useApi'
import { compressImage } from '../../lib/imageCompress'
import { api, errorMessage } from '../../lib/api'
import { invalidateMeta, useMeta } from '../../lib/meta'
import { useToast } from '../../components/Toast'
import ProductPhotosManager from '../../components/admin/ProductPhotosManager'
import NewPhotosPicker from '../../components/admin/NewPhotosPicker'
import SamplePhotosManager from '../../components/admin/SamplePhotosManager'
import { Alert, Field, PageLoader, Spinner } from '../../components/ui'

const EMPTY = {
  name: '',
  brand: '',
  type: 'digicam',
  ml_camera_id: '',
  resolution_mp: '',
  sensor: '',
  video_capability: '',
  description: '',
  is_active: true,
}

function InfoForm({ initial, onSubmit, submitLabel, children }) {
  const [f, setF] = useState(() => ({ ...EMPTY, ...initial, resolution_mp: initial?.resolution_mp ?? '' }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSubmit({
        name: f.name.trim(),
        brand: f.brand.trim(),
        type: f.type,
        ml_camera_id: (f.ml_camera_id ?? '').trim() || null,
        resolution_mp: f.resolution_mp === '' ? null : Number(f.resolution_mp),
        sensor: f.sensor || null,
        video_capability: f.video_capability || null,
        description: f.description || null,
        is_active: f.is_active,
      })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-4">
      <h2 className="font-semibold">Info kamera</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nama model">
          <input className="input" required value={f.name} onChange={set('name')} />
        </Field>
        <Field label="Merek">
          <input className="input" required value={f.brand} onChange={set('brand')} />
        </Field>
        <Field label="Tipe">
          <select className="input" value={f.type} onChange={set('type')}>
            <option value="mirrorless">Mirrorless</option>
            <option value="digicam">Digicam</option>
            <option value="instant">Kamera instan</option>
          </select>
        </Field>
        <Field label="Resolusi (MP)">
          <input className="input" type="number" step="0.1" min="0" value={f.resolution_mp} onChange={set('resolution_mp')} />
        </Field>
        <Field label="Sensor">
          <input className="input" value={f.sensor ?? ''} onChange={set('sensor')} />
        </Field>
        <Field label="Video">
          <input
            className="input"
            placeholder="mis. Full HD 1080p 30fps"
            value={f.video_capability ?? ''}
            onChange={set('video_capability')}
          />
        </Field>
        <Field label="ID kamera di model AI" hint="Dari tim AI, mis. cam-m10. Kosongkan untuk kamera baru (kabari tim AI agar model dilatih ulang).">
          <input className="input" placeholder="cam-..." value={f.ml_camera_id ?? ''} onChange={set('ml_camera_id')} />
        </Field>
      </div>
      <Field label="Deskripsi">
        <textarea className="input min-h-24" value={f.description ?? ''} onChange={set('description')} />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={f.is_active} onChange={set('is_active')} /> Tampil di katalog
      </label>
      {children}
      {error && <Alert tone="error">{error}</Alert>}
      <button className="btn-dark" disabled={busy}>
        {busy && <Spinner className="h-4 w-4" />} {submitLabel}
      </button>
    </form>
  )
}

function PackagesForm({ camera, onSaved }) {
  const toast = useToast()
  const by = Object.fromEntries(camera.packages.map((p) => [p.code, p]))
  const [p24, setP24] = useState({ price: by['24h']?.price ?? '', active: by['24h']?.is_active ?? true })
  const [p6, setP6] = useState({ price: by['6h']?.price ?? '', active: by['6h']?.is_active ?? false })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(e) {
    e.preventDefault()
    const packages = []
    if (p24.price !== '') packages.push({ code: '24h', price: Number(p24.price), is_active: p24.active })
    if (p6.price !== '') packages.push({ code: '6h', price: Number(p6.price), is_active: p6.active })
    setBusy(true)
    setError('')
    try {
      const res = await api.put(`/admin/cameras/${camera.id}/packages`, { packages })
      toast.success('Harga paket disimpan')
      onSaved(res.data.camera)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const row = (label, s, setS) => (
    <div className="grid grid-cols-[1fr_auto] items-end gap-3">
      <Field label={`${label} (Rp)`}>
        <input
          className="input"
          type="number"
          min="0"
          step="1000"
          placeholder="Tidak tersedia"
          value={s.price}
          onChange={(e) => setS({ ...s, price: e.target.value })}
        />
      </Field>
      <label className="mb-2.5 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={s.active} onChange={(e) => setS({ ...s, active: e.target.checked })} /> Aktif
      </label>
    </div>
  )

  return (
    <form onSubmit={save} className="card space-y-3 p-4">
      <h2 className="font-semibold">Harga paket</h2>
      {row('Paket 24 jam', p24, setP24)}
      {row('Paket 6 jam', p6, setP6)}
      <p className="text-xs text-muted">
        Harga baru hanya berlaku untuk pesanan baru. Pesanan lama tetap memakai harga saat dipesan.
      </p>
      {error && <Alert tone="error">{error}</Alert>}
      <button className="btn-dark" disabled={busy}>
        {busy && <Spinner className="h-4 w-4" />} Simpan harga
      </button>
    </form>
  )
}

function ScoresForm({ camera, onSaved }) {
  const toast = useToast()
  const { purpose_tags: tags } = useMeta()
  const [scores, setScores] = useState(() => ({ ...camera.scores }))
  const [busy, setBusy] = useState(false)

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const clean = Object.fromEntries(Object.entries(scores).filter(([, v]) => v))
      const res = await api.put(`/admin/cameras/${camera.id}/scores`, { scores: clean })
      toast.success('Skor rekomendasi disimpan')
      onSaved(res.data.camera)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="card space-y-3 p-4">
      <div>
        <h2 className="font-semibold">Cocok untuk (skor rekomendasi)</h2>
        <p className="text-xs text-muted">1 = kurang cocok, 5 = sangat cocok. Dipakai sistem rekomendasi.</p>
      </div>
      <div className="space-y-2">
        {tags.map((t) => (
          <div key={t.slug} className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm">{t.name}</span>
            <div className="flex gap-1" role="radiogroup" aria-label={t.name}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={scores[t.slug] === n}
                  onClick={() => setScores({ ...scores, [t.slug]: n })}
                  className={`h-8 w-8 rounded-lg border text-sm ${
                    scores[t.slug] === n ? 'border-forest-800 bg-forest-800 text-cream' : 'border-line bg-card'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <button className="btn-dark" disabled={busy}>
        {busy && <Spinner className="h-4 w-4" />} Simpan skor
      </button>
    </form>
  )
}

/** T-092 — Tambah / ubah kamera: info, harga paket, foto, skor (F3.7). */
export default function CameraEditPage() {
  const { id } = useParams()
  const isNew = id === 'baru'
  const navigate = useNavigate()
  const toast = useToast()
  const { data, error, loading, setData } = useApi(isNew ? null : `/admin/cameras/${id}`)
  const [newPk, setNewPk] = useState({ p24: '', p6: '', unit: '' })
  const [newPhotos, setNewPhotos] = useState([])
  const [progress, setProgress] = useState(null) // { done, total } saat mengunggah foto kamera baru

  const onSaved = (camera) => {
    invalidateMeta()
    setData({ camera })
  }

  if (isNew) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Link to="/admin/kamera" className="text-sm text-muted hover:text-ink">
          ← Kamera
        </Link>
        <h1 className="font-display text-2xl">Tambah kamera</h1>
        <InfoForm
          submitLabel={progress ? `Mengunggah foto ${progress.done + 1}/${progress.total}…` : 'Simpan kamera'}
          onSubmit={async (info) => {
            const packages = [{ code: '24h', price: Number(newPk.p24) }]
            if (newPk.p6) packages.push({ code: '6h', price: Number(newPk.p6) })
            const res = await api.post('/admin/cameras', {
              ...info,
              packages,
              units: [{ unit_code: newPk.unit.trim().toUpperCase() }],
            })
            const cam = res.data.camera

            // Kamera sudah tersimpan: unggah foto satu per satu sesuai urutan (yang pertama = foto utama).
            // Foto yang gagal tidak membatalkan kamera; owner bisa menambahkannya lagi di halaman edit.
            const failed = []
            for (let i = 0; i < newPhotos.length; i++) {
              setProgress({ done: i, total: newPhotos.length })
              try {
                const fd = new FormData()
                fd.append('file', await compressImage(newPhotos[i].file))
                await api.post(`/admin/cameras/${cam.id}/images`, fd)
              } catch {
                failed.push(newPhotos[i].file.name)
              }
            }
            setProgress(null)
            invalidateMeta()

            const n = newPhotos.length - failed.length
            toast.success(`${cam.name} ditambahkan${n ? ` dengan ${n} foto` : ''}`)
            if (failed.length) toast.error(`Foto gagal diunggah: ${failed.join(', ')}. Tambahkan lagi di bawah.`)
            navigate(`/admin/kamera/${cam.id}`, { replace: true })
          }}
        >
          <NewPhotosPicker photos={newPhotos} onChange={setNewPhotos} disabled={Boolean(progress)} />
          <div className="grid gap-3 border-t border-line pt-3 sm:grid-cols-3">
            <Field label="Harga 24 jam (Rp)">
              <input
                className="input"
                type="number"
                min="0"
                step="1000"
                required
                value={newPk.p24}
                onChange={(e) => setNewPk({ ...newPk, p24: e.target.value })}
              />
            </Field>
            <Field label="Harga 6 jam (opsional)">
              <input
                className="input"
                type="number"
                min="0"
                step="1000"
                value={newPk.p6}
                onChange={(e) => setNewPk({ ...newPk, p6: e.target.value })}
              />
            </Field>
            <Field label="Kode unit pertama">
              <input
                className="input uppercase"
                required
                placeholder="mis. CANONG7X-01"
                value={newPk.unit}
                onChange={(e) => setNewPk({ ...newPk, unit: e.target.value })}
              />
            </Field>
          </div>
        </InfoForm>
      </div>
    )
  }

  if (loading) return <PageLoader />
  if (error) return <Alert tone="error">{errorMessage(error)}</Alert>
  const cam = data.camera

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/admin/kamera" className="text-sm text-muted hover:text-ink">
        ← Kamera
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-2xl">{cam.name}</h1>
        <Link to={`/kamera/${cam.id}`} target="_blank" className="text-sm text-accent underline">
          Lihat di katalog ↗
        </Link>
      </div>
      <InfoForm
        key={cam.updated_at}
        initial={cam}
        submitLabel="Simpan info"
        onSubmit={async (info) => {
          const res = await api.patch(`/admin/cameras/${cam.id}`, info)
          toast.success('Info kamera disimpan')
          onSaved(res.data.camera)
        }}
      />
      <PackagesForm key={`pk-${JSON.stringify(cam.packages)}`} camera={cam} onSaved={onSaved} />
      <ProductPhotosManager camera={cam} onSaved={onSaved} />
      <SamplePhotosManager camera={cam} />
      <ScoresForm key={`sc-${JSON.stringify(cam.scores)}`} camera={cam} onSaved={onSaved} />
      <section className="card p-4 text-sm">
        <h2 className="font-semibold">Unit fisik ({cam.units.length})</h2>
        <p className="mt-1 text-ink-soft">
          {cam.units.map((u) => `${u.unit_code}${u.status !== 'active' ? ` (${u.status})` : ''}`).join(', ')}
        </p>
        <Link to="/admin/unit" className="mt-2 inline-block text-accent underline">
          Kelola unit →
        </Link>
      </section>
    </div>
  )
}
