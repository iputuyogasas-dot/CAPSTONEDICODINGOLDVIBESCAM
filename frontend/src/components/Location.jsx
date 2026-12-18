import { useLocationInfo } from '../lib/location'

/** Peta Google Maps (embed tanpa API key). Dimuat lazy supaya tidak memperlambat halaman. */
export function LocationMap({ loc, className = '' }) {
  return (
    <div className={`overflow-hidden rounded-lg border border-line bg-paper-200 ${className}`}>
      <iframe
        title={`Peta lokasi ${loc.name}`}
        src={loc.embedUrl}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="h-full min-h-64 w-full border-0"
      />
    </div>
  )
}

/** Kartu ringkas: dipakai di halaman pesanan berhasil & cek status. */
export function LocationCard({ title = 'Lokasi ambil & kembali', className = '' }) {
  const loc = useLocationInfo()
  if (!loc.has) return null
  return (
    <div className={`card p-4 ${className}`}>
      <p className="eyebrow">{title}</p>
      <p className="mt-2 font-semibold">{loc.name}</p>
      <p className="whitespace-pre-line text-sm text-ink-soft">{loc.address}</p>
      {loc.note && <p className="mt-1 text-sm text-muted">Patokan: {loc.note}</p>}
      <a href={loc.mapsUrl} target="_blank" rel="noreferrer" className="link-arrow mt-3">
        Buka di Google Maps
      </a>
    </div>
  )
}
