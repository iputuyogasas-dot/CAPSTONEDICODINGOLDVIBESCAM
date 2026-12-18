import { useState } from 'react'
import { api, assetUrl, errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { compressImage, formatSize, ACCEPTED } from '../../lib/imageCompress'
import { useToast } from '../Toast'
import { Alert, Field, Modal, Spinner } from '../ui'

const MAX_FILES = 10

/** T-137 — Kelola hasil foto dari customer untuk satu model kamera (owner). */
export default function SamplePhotosManager({ camera }) {
  const toast = useToast()
  const { data, loading, setData } = useApi(`/admin/cameras/${camera.id}/sample-photos`)
  const [files, setFiles] = useState([])
  const [form, setForm] = useState({ caption: '', credit: '', consent: false })
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const items = data?.items ?? []

  function pick(e) {
    const chosen = [...(e.target.files ?? [])]
    e.target.value = ''
    setError('')
    if (chosen.length > MAX_FILES)
      setError(`Maksimal ${MAX_FILES} foto sekali unggah; ${MAX_FILES} foto pertama dipakai.`)
    setFiles(chosen.slice(0, MAX_FILES).map((f) => ({ file: f, preview: URL.createObjectURL(f) })))
  }

  function clearPicked() {
    files.forEach((f) => URL.revokeObjectURL(f.preview))
    setFiles([])
  }

  async function upload() {
    if (!files.length) return
    if (!form.consent) {
      setError('Centang persetujuan customer terlebih dahulu.')
      return
    }
    setError('')
    try {
      setProgress({ label: 'Mengompres foto…', pct: 0 })
      const fd = new FormData()
      let total = 0
      for (const [i, f] of files.entries()) {
        const c = await compressImage(f.file)
        total += c.size
        fd.append('files', c)
        setProgress({ label: `Mengompres foto ${i + 1}/${files.length}…`, pct: 0 })
      }
      if (form.caption.trim()) fd.append('caption', form.caption.trim())
      if (form.credit.trim()) fd.append('credit', form.credit.trim())
      const res = await api.post(`/admin/cameras/${camera.id}/sample-photos`, fd, {
        onUploadProgress: (e) =>
          setProgress({
            label: `Mengunggah ${formatSize(total)}…`,
            pct: e.total ? Math.round((e.loaded / e.total) * 100) : 0,
          }),
      })
      setData({ items: res.data.items })
      toast.success(`${files.length} hasil foto ditambahkan`)
      clearPicked()
      setForm({ caption: '', credit: '', consent: false })
    } catch (err) {
      setError(err.response ? errorMessage(err) : err.message)
    } finally {
      setProgress(null)
    }
  }

  async function update(photo, body, msg) {
    setBusyId(photo.id)
    try {
      const res = await api.patch(`/admin/sample-photos/${photo.id}`, body)
      setData({ items: res.data.items })
      if (msg) toast.success(msg)
      return true
    } catch (err) {
      toast.error(errorMessage(err))
      return false
    } finally {
      setBusyId(null)
    }
  }

  async function remove(photo) {
    if (!window.confirm('Hapus hasil foto ini?')) return
    setBusyId(photo.id)
    try {
      const res = await api.delete(`/admin/sample-photos/${photo.id}`)
      setData({ items: res.data.items })
      toast.success('Hasil foto dihapus')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const shown = items.filter((p) => p.is_published).length

  return (
    <section className="card space-y-4 p-4">
      <div>
        <h2 className="font-semibold">Hasil foto dari customer</h2>
        <p className="text-xs text-muted">
          Contoh jepretan dengan kamera ini. Tampil di halaman detail kamera & galeri “Hasil foto”.
          {items.length > 0 && ` ${shown} dari ${items.length} foto ditampilkan.`}
        </p>
      </div>

      {/* Unggah */}
      <div className="space-y-3 rounded-xl border border-dashed border-line p-3">
        <label
          className={`btn-dark w-full cursor-pointer sm:w-auto ${progress ? 'pointer-events-none opacity-50' : ''}`}
        >
          + Pilih foto (maks {MAX_FILES})
          <input type="file" multiple accept={ACCEPTED.join(',')} className="hidden" onChange={pick} />
        </label>

        {files.length > 0 && (
          <>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {files.map((f) => (
                <img key={f.preview} src={f.preview} alt="" className="aspect-square w-full rounded-lg object-cover" />
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Caption (opsional)" hint="Berlaku untuk semua foto yang dipilih">
                <input
                  className="input"
                  maxLength={200}
                  placeholder="mis. Wisuda UNUD, sore hari"
                  value={form.caption}
                  onChange={(e) => setForm({ ...form, caption: e.target.value })}
                />
              </Field>
              <Field label="Kredit (opsional)" hint="mis. akun IG customer">
                <input
                  className="input"
                  maxLength={100}
                  placeholder="@namaakun"
                  value={form.credit}
                  onChange={(e) => setForm({ ...form, credit: e.target.value })}
                />
              </Field>
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={form.consent}
                onChange={(e) => setForm({ ...form, consent: e.target.checked })}
              />
              Customer sudah setuju fotonya (dan nama/akunnya) ditampilkan di website.
            </label>
            {progress && (
              <div>
                <p className="text-xs text-muted">{progress.label}</p>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
                  <div className="h-full bg-accent transition-all" style={{ width: `${progress.pct}%` }} />
                </div>
              </div>
            )}
            <div className="flex gap-2">
              <button className="btn-primary" onClick={upload} disabled={Boolean(progress)}>
                {progress && <Spinner className="h-4 w-4" />} Unggah {files.length} foto
              </button>
              <button className="btn-ghost" onClick={clearPicked} disabled={Boolean(progress)}>
                Batal
              </button>
            </div>
          </>
        )}
        {error && <Alert tone="error">{error}</Alert>}
      </div>

      {/* Daftar */}
      {loading ? (
        <p className="text-sm text-muted">Memuat…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted">Belum ada hasil foto untuk kamera ini.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((p, i) => (
            <div
              key={p.id}
              className={`overflow-hidden rounded-xl border border-line ${p.is_published ? '' : 'opacity-60'}`}
            >
              <div className="relative">
                <img
                  src={assetUrl(p.url)}
                  alt={p.caption ?? ''}
                  className="aspect-square w-full bg-paper object-cover"
                  loading="lazy"
                />
                {!p.is_published && <span className="chip absolute left-2 top-2 bg-forest-800 text-cream">Disembunyikan</span>}
                {busyId === p.id && (
                  <div className="absolute inset-0 flex items-center justify-center bg-card/70">
                    <Spinner />
                  </div>
                )}
              </div>
              <div className="space-y-1.5 p-2 text-xs">
                <p className="truncate" title={p.caption ?? ''}>
                  {p.caption || <span className="text-muted">Tanpa caption</span>}
                </p>
                {p.credit && <p className="truncate text-muted">{p.credit}</p>}
                <div className="flex gap-1">
                  <button
                    className="btn-outline btn-sm flex-1"
                    disabled={busyId !== null}
                    onClick={() => setEditing({ ...p })}
                  >
                    Ubah
                  </button>
                  <button
                    className="btn-outline btn-sm px-2"
                    disabled={busyId !== null || i === 0}
                    onClick={() => update(p, { move: 'up' })}
                    aria-label="Geser ke depan"
                  >
                    ←
                  </button>
                  <button
                    className="btn-outline btn-sm px-2"
                    disabled={busyId !== null || i === items.length - 1}
                    onClick={() => update(p, { move: 'down' })}
                    aria-label="Geser ke belakang"
                  >
                    →
                  </button>
                </div>
                <div className="flex justify-between">
                  <button
                    className="underline"
                    disabled={busyId !== null}
                    onClick={() =>
                      update(
                        p,
                        { is_published: !p.is_published },
                        p.is_published ? 'Foto disembunyikan' : 'Foto ditampilkan',
                      )
                    }
                  >
                    {p.is_published ? 'Sembunyikan' : 'Tampilkan'}
                  </button>
                  <button className="text-bad underline" disabled={busyId !== null} onClick={() => remove(p)}>
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Ubah caption & kredit"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setEditing(null)}>
              Batal
            </button>
            <button
              className="btn-primary"
              disabled={busyId !== null}
              onClick={async () => {
                const ok = await update(
                  editing,
                  { caption: editing.caption ?? '', credit: editing.credit ?? '' },
                  'Disimpan',
                )
                if (ok) setEditing(null)
              }}
            >
              Simpan
            </button>
          </>
        }
      >
        {editing && (
          <div className="space-y-3">
            <img src={assetUrl(editing.url)} alt="" className="max-h-64 w-full rounded-xl bg-paper object-contain" />
            <Field label="Caption">
              <input
                className="input"
                maxLength={200}
                value={editing.caption ?? ''}
                onChange={(e) => setEditing({ ...editing, caption: e.target.value })}
              />
            </Field>
            <Field label="Kredit">
              <input
                className="input"
                maxLength={100}
                value={editing.credit ?? ''}
                onChange={(e) => setEditing({ ...editing, credit: e.target.value })}
              />
            </Field>
          </div>
        )}
      </Modal>
    </section>
  )
}
