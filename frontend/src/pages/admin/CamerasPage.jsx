import { Link } from 'react-router-dom'
import { useApi } from '../../lib/useApi'
import { assetUrl, errorMessage } from '../../lib/api'
import { rupiah, TYPE_LABEL } from '../../lib/format'
import { Alert, PageLoader } from '../../components/ui'

/** T-092 — Daftar kamera (owner). */
export default function CamerasPage() {
  const { data, error, loading } = useApi('/admin/cameras')
  if (loading) return <PageLoader />
  if (error) return <Alert tone="error">{errorMessage(error)}</Alert>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl">Kamera & harga</h1>
        <Link to="/admin/kamera/baru" className="btn-primary">
          + Tambah kamera
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {data.items.map((c) => {
          const img = c.images.find((i) => i.is_primary) ?? c.images[0]
          return (
            <Link key={c.id} to={`/admin/kamera/${c.id}`} className={`card flex gap-3 p-3 hover:shadow-md ${c.is_active ? '' : 'opacity-60'}`}>
              <div className="h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-paper">
                {img && <img src={assetUrl(img.url)} alt="" className="h-full w-full object-cover" loading="lazy" />}
              </div>
              <div className="min-w-0 text-sm">
                <p className="truncate font-semibold">{c.name}</p>
                <p className="text-xs text-muted">
                  {TYPE_LABEL[c.type]} · {c.units.length} unit{!c.is_active && ' · nonaktif'}
                </p>
                <p className="mt-1">
                  {c.packages
                    .filter((p) => p.is_active)
                    .map((p) => `${p.duration_hours} jam ${rupiah(p.price)}`)
                    .join(' · ')}
                </p>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
