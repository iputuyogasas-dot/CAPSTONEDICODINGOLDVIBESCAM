/**
 * Elemen brand & dekorasi dari DOCS/style.json (decorations.*, components.navbar.logo, components.marquee).
 */
import { Link } from 'react-router-dom'

const WORDMARK = '/images/brand/logo-wordmark.webp' // coklat, untuk latar terang
const WORDMARK_DARK = '/images/brand/logo-wordmark-dark.webp' // krem, untuk latar gelap

/**
 * Wordmark Oldvibescam (sudah memuat "Digicam rent"). `onDark` = selalu versi krem (sidebar/footer hijau);
 * selain itu versi coklat yang otomatis berganti krem saat dark mode. Aset: scripts/brand-assets.py.
 */
export function Logo({ to = '/', tagline = null, onDark = false, onClick, className = 'h-10' }) {
  const img = `w-auto ${className}`
  return (
    <Link to={to} onClick={onClick} className="inline-flex shrink-0 flex-col leading-none" aria-label="Oldvibescam, beranda">
      {onDark ? (
        <img src={WORDMARK_DARK} alt="" width="788" height="200" className={img} />
      ) : (
        <>
          <img src={WORDMARK} alt="" width="788" height="200" className={`${img} dark:hidden`} />
          <img src={WORDMARK_DARK} alt="" width="788" height="200" className={`${img} hidden dark:block`} />
        </>
      )}
      {tagline && (
        <span className={`mt-1.5 text-[0.5625rem] font-semibold uppercase tracking-[0.16em] ${onDark ? 'text-on-dark-muted' : 'text-muted'}`}>
          {tagline}
        </span>
      )}
    </Link>
  )
}

/** Badge kotak Oldvibescam (kamera + polaroid). */
export function LogoBadge({ className = 'h-40' }) {
  return <img src="/images/brand/logo-badge.webp" alt="Oldvibescam — Digicam rent" width="480" height="397" className={`w-auto ${className}`} />
}

/** Bintang bergerigi (zigzag 26 titik) di belakang foto hero. */
export function Sunburst({ className = '', points = 26 }) {
  const pts = []
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? 50 : 41
    const a = (Math.PI * i) / points - Math.PI / 2
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`)
  }
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <polygon points={pts.join(' ')} fill="currentColor" />
    </svg>
  )
}

/** Bintang 4 sudut kecil. */
export function Sparkle({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 0c.7 6.6 4.8 10.9 12 12-7.2 1.1-11.3 5.4-12 12-.7-6.6-4.8-10.9-12-12C7.2 10.9 11.3 6.6 12 0Z" fill="currentColor" />
    </svg>
  )
}

/** Foto berbingkai putih 6px, miring, dengan bayangan "ditempel". */
export function TiltedPhoto({ src, alt = '', rotate = 6, className = '', imgClassName = '' }) {
  return (
    <div
      className={`overflow-hidden rounded-lg border-[6px] border-white bg-paper-50 shadow-photo ${className}`}
      style={{ transform: `rotate(${rotate}deg)` }}
    >
      {src && <img src={src} alt={alt} className={`h-full w-full object-cover ${imgClassName}`} />}
    </div>
  )
}

/** Pita teks berjalan (pink, kapital, pemisah "+"). Berhenti saat hover & saat reduced motion. */
export function Marquee({ items }) {
  const row = (hidden) => (
    <div className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {items.map((t) => (
        <span key={t} className="flex items-center font-display text-display-md text-ink">
          <span className="px-6">{t}</span>
          <span aria-hidden="true">+</span>
        </span>
      ))}
    </div>
  )
  return (
    <div className="group overflow-hidden theme-light border-y border-ink bg-blush-400">
      <div className="flex h-12 w-max animate-marquee items-center group-hover:[animation-play-state:paused]">
        {row(false)}
        {row(true)}
      </div>
    </div>
  )
}

/** Judul section: eyebrow + judul display dengan kata aksen + deskripsi kecil di kanan. */
export function SectionHeader({ eyebrow, title, aside, onDark = false, className = '' }) {
  return (
    <div className={`grid gap-4 md:grid-cols-12 md:items-end ${className}`}>
      <div className="md:col-span-7">
        {eyebrow && <p className={`eyebrow ${onDark ? 'text-cream' : ''}`}>{eyebrow}</p>}
        <h2 className={`mt-3 font-display text-display-xl ${onDark ? 'text-cream' : ''}`}>{title}</h2>
      </div>
      {aside && <p className="text-sm text-muted md:col-span-4 md:col-start-9">{aside}</p>}
    </div>
  )
}
