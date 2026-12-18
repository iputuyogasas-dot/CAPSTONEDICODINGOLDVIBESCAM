import { useRef, useState } from 'react'
import { api, assetUrl, errorMessage } from '../../lib/api'
import { compressImage, ACCEPTED } from '../../lib/imageCompress'
import { useToast } from '../Toast'
import { Spinner } from '../ui'

/**
 * T-079 / T-138 — Foto produk kamera (owner): tambah, ganti, jadikan utama, geser urutan, hapus.
 * Foto dikompres di browser sebelum diunggah.
 */
export default function ProductPhotosManager({ camera, onSaved }) {
  const toast = useToast()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(null) // id foto / 'add' yang sedang diproses
  const replaceInput = useRef(null)
  const replaceTarget = useRef(null)

  // Urutan tampil = urutan di katalog (foto utama selalu jadi kartu katalog)
  const images = [...camera.images].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)

  async function call(key, fn, msg) {
    setBusy(key)
    try {
      const res = await fn()
      if (msg) toast.success(msg)
      onSaved(res.data.camera)
      return true
    } catch (err) {
      toast.error(err.response ? errorMessage(err) : err.message)
      return false
    } finally {
      setBusy(null)
    }
  }

  async function asForm(file) {
    const fd = new FormData()
    fd.append('file', await compressImage(file))
    return fd
  }

  async function onAdd(e) {
    const files = [...(e.target.files ?? [])]
    e.target.value = ''
    for (let i = 0; i < files.length; i++) {
      const last = i === files.length - 1
      const ok = await call(
        'add',
        async () => api.post(`/admin/cameras/${camera.id}/images`, await asForm(files[i])),
        last ? (files.length > 1 ? `${files.length} foto ditambahkan` : 'Foto ditambahkan') : null,
      )
      if (!ok) break
    }
  }

  function onReplace(e) {
    const file = e.target.files?.[0]
    const img = replaceTarget.current
    e.target.value = ''
    if (file && img)
      call(img.id, async () => api.post(`/admin/images/${img.id}/replace`, await asForm(file)), 'Foto diganti')
  }

  async function addUrl() {
    const ok = await call(
      'add',
      () => api.post(`/admin/cameras/${camera.id}/images`, { url: url.trim() }),
      'Foto ditambahkan',
    )
    if (ok) setUrl('')
  }

  return (
    <section className="card space-y-3 p-4">
      <div>
        <h2 className="font-semibold">Foto produk</h2>
        <p className="text-xs text-muted">
          Foto kamera di katalog & halaman detail. Foto utama dipakai di kartu katalog.
        </p>
      </div>

      <input ref={replaceInput} type="file" accept={ACCEPTED.join(',')} className="hidden" onChange={onReplace} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {images.map((img, i) => (
          <div
            key={img.id}
            className={`overflow-hidden rounded-xl border ${img.is_primary ? 'border-ink' : 'border-line'}`}
          >
            <div className="relative">
              <img src={assetUrl(img.url)} alt="" className="aspect-[4/3] w-full bg-paper-200 object-contain" />
              {busy === img.id && (
                <div className="absolute inset-0 flex items-center justify-center bg-card/70">
                  <Spinner />
                </div>
              )}
              {img.is_primary && <span className="chip absolute left-2 top-2 bg-forest-800 text-cream">Foto utama</span>}
            </div>
            <div className="space-y-1.5 p-2 text-xs">
              <div className="flex gap-1">
                <button
                  className="btn-outline btn-sm flex-1"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    replaceTarget.current = img
                    replaceInput.current?.click()
                  }}
                >
                  Ganti
                </button>
                <button
                  className="btn-outline btn-sm px-2"
                  disabled={Boolean(busy) || i === 0}
                  onClick={() => call(img.id, () => api.patch(`/admin/images/${img.id}`, { move: 'up' }))}
                  aria-label="Geser ke kiri"
                  title="Geser ke kiri"
                >
                  ←
                </button>
                <button
                  className="btn-outline btn-sm px-2"
                  disabled={Boolean(busy) || i === images.length - 1}
                  onClick={() => call(img.id, () => api.patch(`/admin/images/${img.id}`, { move: 'down' }))}
                  aria-label="Geser ke kanan"
                  title="Geser ke kanan"
                >
                  →
                </button>
              </div>
              <div className="flex items-center justify-between gap-1">
                {!img.is_primary ? (
                  <button
                    className="underline"
                    disabled={Boolean(busy)}
                    onClick={() =>
                      call(
                        img.id,
                        () => api.patch(`/admin/images/${img.id}`, { is_primary: true }),
                        'Foto utama diganti',
                      )
                    }
                  >
                    Jadikan utama
                  </button>
                ) : (
                  <span />
                )}
                <button
                  className="text-bad underline"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    window.confirm('Hapus foto ini?') &&
                    call(img.id, () => api.delete(`/admin/images/${img.id}`), 'Foto dihapus')
                  }
                >
                  Hapus
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <label className={`btn-dark cursor-pointer ${busy ? 'pointer-events-none opacity-50' : ''}`}>
          {busy === 'add' ? <Spinner className="h-4 w-4" /> : '+'} Tambah foto
          <input type="file" multiple accept={ACCEPTED.join(',')} className="hidden" onChange={onAdd} disabled={Boolean(busy)} />
        </label>
        <div className="flex flex-1 gap-2">
          <input
            className="input"
            placeholder="atau tempel URL foto (https://…)"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button className="btn-outline" disabled={Boolean(busy) || !url.trim()} onClick={addUrl}>
            Tambah
          </button>
        </div>
      </div>
      <p className="text-xs text-muted">
        JPG, PNG, atau WEBP. Foto besar dari HP otomatis dikecilkan sebelum diunggah.
      </p>
    </section>
  )
}
