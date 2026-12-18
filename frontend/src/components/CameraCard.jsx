import { Link } from 'react-router-dom'
import { assetUrl } from '../lib/api'
import { rupiah, rupiahShort } from '../lib/format'
import { useCompare } from '../lib/compare'

function CompareToggle({ camera }) {
  const compare = useCompare()
  if (!compare) return null
  const active = compare.has(camera.id)
  const disabled = !active && compare.full
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        compare.toggle(camera)
      }}
      disabled={disabled}
      aria-pressed={active}
      title={disabled ? 'Maksimal 3 kamera' : 'Bandingkan'}
      className={`absolute right-4 top-4 z-10 rounded-full border px-2.5 py-1 text-[0.6875rem] font-semibold shadow-card transition disabled:opacity-40 ${
        active ? 'border-ink bg-ink text-paper' : 'border-transparent bg-card text-ink hover:border-ink'
      }`}
    >
      {active ? '✓ Dibandingkan' : '+ Bandingkan'}
    </button>
  )
}

export function PackagePrices({ packages }) {
  return (
    <span>
      {packages.map((p, i) => (
        <span key={p.code}>
          {i > 0 && <span className="text-muted"> · </span>}
          {p.duration_hours} jam <strong>{rupiahShort(p.price)}</strong>
        </span>
      ))}
    </span>
  )
}

export function AvailabilityLabel({ camera }) {
  const chip = (cls, text) => (
    <span className={`chip ${cls}`}>
      <span className="dot" aria-hidden="true" />
      {text}
    </span>
  )
  if (camera.availability_scope === 'schedule') {
    return camera.available
      ? chip('bg-forest-100 text-forest-900', 'Tersedia di jadwal ini')
      : chip('bg-paper-200 text-ink-500', 'Tidak tersedia')
  }
  return camera.available
    ? chip('bg-forest-100 text-forest-900', 'Tersedia sekarang')
    : chip('bg-mustard-100 text-warn', 'Sedang disewa · cek jadwal')
}

const TYPE_TAG = { mirrorless: 'Mirrorless', digicam: 'Digicam', instant: 'Instan' }

/** Kartu kamera katalog (style.json components.productCard). */
export default function CameraCard({ camera, linkSearch = '' }) {
  const p6 = camera.packages.find((p) => p.code === '6h')
  const p24 = camera.packages.find((p) => p.code === '24h')
  const headline = p6 ?? p24
  // Tombol bandingkan berada DI LUAR <Link> (tombol di dalam link tidak valid) dan di atas foto (z-10)
  return (
    <div className="group relative flex flex-col transition duration-200 ease-standard hover:-translate-y-0.5">
      <CompareToggle camera={camera} />
      <Link
        to={`/kamera/${camera.id}${linkSearch}`}
        className="flex flex-1 flex-col overflow-hidden rounded-md border border-line bg-card shadow-card"
      >
        <div className="relative m-2 mb-0 aspect-[4/3] overflow-hidden rounded-sm bg-paper-50">
          {camera.image_url && (
            <img
              src={assetUrl(camera.image_url)}
              alt={camera.name}
              loading="lazy"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
            />
          )}
          <span className="absolute left-2 top-2 rounded-sm bg-card px-1.5 py-0.5 text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-ink">
            {TYPE_TAG[camera.type] ?? camera.type}
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-2.5 p-4">
          <h3 className="font-display text-display-sm">{camera.name}</h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <AvailabilityLabel camera={camera} />
            {p6 && <span className="chip border border-line text-ink-700">Bisa 6 jam</span>}
          </div>
          <p className="text-xs text-muted">
            {camera.resolution_mp ? `${camera.resolution_mp} MP · ` : ''}
            <PackagePrices packages={camera.packages} />
          </p>
          <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
            <span className="text-label font-semibold uppercase text-ink">
              {camera.total_price !== null && camera.total_price !== undefined
                ? rupiah(camera.total_price)
                : headline
                  ? `${rupiahShort(headline.price)} / ${headline.duration_hours} jam`
                  : '-'}
            </span>
            <span className="link-arrow">Detail</span>
          </div>
        </div>
      </Link>
    </div>
  )
}
