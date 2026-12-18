import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { assetUrl } from '../lib/api'

/** Tampilan foto besar dengan geser kiri/kanan (tombol, panah keyboard, swipe di HP). */
export function Lightbox({ photos, index, onClose, onIndex }) {
  const touchX = useRef(null)
  const photo = photos[index]
  const go = useCallback((d) => onIndex((index + d + photos.length) % photos.length), [index, photos.length, onIndex])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [go, onClose])

  if (!photo) return null
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#14110f] text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Hasil foto"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return
        const dx = e.changedTouches[0].clientX - touchX.current
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
        touchX.current = null
      }}
    >
      <div className="flex items-center justify-between px-4 py-3 text-sm">
        <span className="opacity-70">
          {index + 1} / {photos.length}
        </span>
        <button className="rounded-lg px-3 py-1.5 hover:bg-white/10" onClick={onClose} aria-label="Tutup">
          ✕
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2" onClick={onClose}>
        <img
          src={assetUrl(photo.url)}
          alt={photo.caption ?? 'Hasil foto customer'}
          className="max-h-full max-w-full object-contain"
          onClick={(e) => e.stopPropagation()}
        />
        {photos.length > 1 && (
          <>
            <button
              className="absolute left-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 px-3 py-2 text-xl hover:bg-white/20 sm:block"
              onClick={(e) => {
                e.stopPropagation()
                go(-1)
              }}
              aria-label="Foto sebelumnya"
            >
              ‹
            </button>
            <button
              className="absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 px-3 py-2 text-xl hover:bg-white/20 sm:block"
              onClick={(e) => {
                e.stopPropagation()
                go(1)
              }}
              aria-label="Foto berikutnya"
            >
              ›
            </button>
          </>
        )}
      </div>
      <div className="min-h-16 px-4 py-3 text-center text-sm">
        {photo.model_name && (
          <Link to={`/kamera/${photo.camera_model_id}`} className="font-semibold underline" onClick={onClose}>
            {photo.model_name}
          </Link>
        )}
        {photo.caption && <p className="mt-0.5">{photo.caption}</p>}
        {photo.credit && <p className="mt-0.5 text-xs opacity-70">Foto oleh {photo.credit}</p>}
      </div>
    </div>
  )
}

/** Grid foto persegi + lightbox. */
export function SamplePhotoGrid({ photos, showModel = false, className = 'grid-cols-3 sm:grid-cols-4' }) {
  const [open, setOpen] = useState(null)
  return (
    <>
      <div className={`grid gap-1.5 ${className}`}>
        {photos.map((p, i) => (
          <button
            key={p.id}
            onClick={() => setOpen(i)}
            className="group relative aspect-square overflow-hidden rounded-lg bg-line"
            aria-label={`Buka foto ${i + 1}${p.caption ? `: ${p.caption}` : ''}`}
          >
            <img
              src={assetUrl(p.url)}
              alt={p.caption ?? 'Hasil foto customer'}
              loading="lazy"
              className="h-full w-full object-cover transition group-hover:scale-105"
            />
            {showModel && p.model_name && (
              <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-night/80 to-transparent px-2 pb-1.5 pt-4 text-left text-[11px] font-medium text-white">
                {p.model_name}
              </span>
            )}
          </button>
        ))}
      </div>
      {open !== null && <Lightbox photos={photos} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </>
  )
}
