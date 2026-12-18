import { useEffect, useRef, useState } from 'react'
import { ACCEPTED, formatSize } from '../../lib/imageCompress'

const MAX_PHOTOS = 8

/**
 * Pilih foto produk saat menambah kamera baru (sebelum kamera punya id).
 * Foto hanya disimpan di browser dulu; halaman induk mengunggahnya setelah kamera dibuat.
 * Urutan = urutan di katalog, foto pertama jadi foto utama.
 */
export default function NewPhotosPicker({ photos, onChange, disabled }) {
  const input = useRef(null)
  const [drag, setDrag] = useState(false)
  const [error, setError] = useState('')

  // Bebaskan URL pratinjau saat komponen dilepas (foto yang dihapus dibebaskan di remove())
  const latest = useRef(photos)
  useEffect(() => {
    latest.current = photos
  }, [photos])
  useEffect(() => () => latest.current.forEach((p) => URL.revokeObjectURL(p.preview)), [])

  function add(fileList) {
    setError('')
    const files = [...fileList]
    const bad = files.filter((f) => !ACCEPTED.includes(f.type))
    const ok = files.filter((f) => ACCEPTED.includes(f.type))
    const room = MAX_PHOTOS - photos.length
    if (bad.length) setError(`${bad.map((f) => f.name).join(', ')}: format harus JPG, PNG, atau WEBP`)
    else if (ok.length > room) setError(`Maksimal ${MAX_PHOTOS} foto. Sisanya bisa ditambah nanti di halaman edit.`)
    const next = ok.slice(0, Math.max(room, 0)).map((file) => ({
      key: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      preview: URL.createObjectURL(file),
    }))
    if (next.length) onChange([...photos, ...next])
  }

  function remove(key) {
    const p = photos.find((x) => x.key === key)
    if (p) URL.revokeObjectURL(p.preview)
    onChange(photos.filter((x) => x.key !== key))
  }

  function makePrimary(key) {
    const p = photos.find((x) => x.key === key)
    onChange([p, ...photos.filter((x) => x.key !== key)])
  }

  function move(i, dir) {
    const j = i + dir
    if (j < 0 || j >= photos.length) return
    const next = [...photos]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }

  return (
    <section className="space-y-3 border-t border-line pt-3">
      <div>
        <h3 className="font-semibold">Foto kamera</h3>
        <p className="text-xs text-muted">
          Opsional, bisa lebih dari satu. Foto pertama jadi foto utama di kartu katalog. PNG berlatar transparan
          tetap transparan.
        </p>
      </div>

      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p.key} className={`overflow-hidden rounded-lg border ${i === 0 ? 'border-ink' : 'border-line'}`}>
              <div className="relative bg-paper-200">
                <img src={p.preview} alt={p.file.name} className="aspect-[4/3] w-full object-contain" />
                {i === 0 && <span className="chip absolute left-2 top-2 bg-forest-800 text-cream">Foto utama</span>}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => remove(p.key)}
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-night/70 text-sm text-cream hover:bg-night"
                  aria-label={`Hapus ${p.file.name}`}
                  title="Hapus"
                >
                  ✕
                </button>
              </div>
              <div className="space-y-1.5 p-2 text-xs">
                <p className="truncate text-muted" title={p.file.name}>
                  {p.file.name} · {formatSize(p.file.size)}
                </p>
                <div className="flex items-center gap-1">
                  {i === 0 ? (
                    <span className="flex-1" />
                  ) : (
                    <button
                      type="button"
                      className="flex-1 text-left underline"
                      disabled={disabled}
                      onClick={() => makePrimary(p.key)}
                    >
                      Jadikan utama
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-outline btn-sm px-2"
                    disabled={disabled || i === 0}
                    onClick={() => move(i, -1)}
                    aria-label="Geser ke kiri"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    className="btn-outline btn-sm px-2"
                    disabled={disabled || i === photos.length - 1}
                    onClick={() => move(i, 1)}
                    aria-label="Geser ke kanan"
                  >
                    →
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {photos.length < MAX_PHOTOS && (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-disabled={disabled}
          onClick={() => !disabled && input.current?.click()}
          onKeyDown={(e) => {
            if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault()
              input.current?.click()
            }
          }}
          onDragOver={(e) => {
            e.preventDefault()
            if (!disabled) setDrag(true)
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDrag(false)
            if (!disabled) add(e.dataTransfer.files)
          }}
          className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-[1.5px] border-dashed px-4 py-6 text-center transition ${
            drag ? 'border-coral-500 bg-coral-100' : 'border-line hover:border-ink'
          } ${disabled ? 'pointer-events-none opacity-50' : ''}`}
        >
          <span className="text-label font-semibold uppercase text-ink">+ Pilih foto</span>
          <span className="text-xs text-muted">atau seret foto ke sini · JPG, PNG, WEBP · maks {MAX_PHOTOS} foto</span>
          <input
            ref={input}
            type="file"
            multiple
            accept={ACCEPTED.join(',')}
            className="hidden"
            onChange={(e) => {
              add(e.target.files)
              e.target.value = ''
            }}
          />
        </div>
      )}
      {error && <p className="field-error">{error}</p>}
    </section>
  )
}
