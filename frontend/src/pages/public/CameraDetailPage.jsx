import { useEffect, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useApi } from '../../lib/useApi'
import { assetUrl, errorMessage } from '../../lib/api'
import { rupiah, TYPE_LABEL } from '../../lib/format'
import { Alert, PageLoader } from '../../components/ui'
import BookingPanel from '../../components/booking/BookingPanel'
import { SamplePhotoGrid } from '../../components/SamplePhotos'

function Gallery({ images, name }) {
  const [active, setActive] = useState(0)
  if (!images.length) return <div className="card aspect-[4/3] bg-paper" />
  return (
    <div>
      <div className="card aspect-[4/3] overflow-hidden bg-paper">
        <img src={assetUrl(images[active].url)} alt={name} className="h-full w-full object-cover" />
      </div>
      {images.length > 1 && (
        <div className="-mx-1 mt-2 flex snap-x gap-2 overflow-x-auto px-1 pb-1">
          {images.map((img, i) => (
            <button
              key={img.id}
              onClick={() => setActive(i)}
              className={`h-16 w-20 shrink-0 snap-start overflow-hidden rounded-lg border-2 ${
                i === active ? 'border-ink' : 'border-transparent'
              }`}
              aria-label={`Foto ${i + 1}`}
            >
              <img src={assetUrl(img.url)} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function CameraDetailPage() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const { data: cam, error, loading } = useApi(`/cameras/${id}`)
  const { hash } = useLocation()

  // Dari rekomendasi ("Sewa sekarang") -> langsung ke panel pemesanan
  useEffect(() => {
    if (cam && hash === '#sewa') {
      requestAnimationFrame(() =>
        document.getElementById('sewa')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      )
    }
  }, [cam, hash])

  if (loading) return <PageLoader />
  if (error)
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <Alert tone="error">{errorMessage(error)}</Alert>
        <Link to="/kamera" className="btn-outline mt-4">
          Kembali ke katalog
        </Link>
      </main>
    )

  const specs = [
    ['Tipe', TYPE_LABEL[cam.type]],
    ['Resolusi', cam.resolution_mp ? `${cam.resolution_mp} MP` : null],
    ['Sensor', cam.sensor],
    ['Video', cam.video_capability ?? 'Tidak ada'],
    ['Merek', cam.brand],
  ].filter(([, v]) => v)

  const initial = {
    date: sp.get('date') ?? '',
    time: sp.get('time') ?? '',
    qty_24h: sp.get('qty_24h') ?? undefined,
    qty_6h: sp.get('qty_6h') ?? undefined,
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <Link to="/kamera" className="text-sm text-muted hover:text-ink">
        ← Katalog
      </Link>
      <div className="mt-3 grid gap-8 lg:grid-cols-[1fr_28rem]">
        <div className="space-y-6">
          <Gallery images={cam.images} name={cam.name} />
          <div>
            <h1 className="font-display text-display-lg">{cam.name}</h1>
            {cam.description && <p className="mt-2 text-ink-soft">{cam.description}</p>}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {cam.packages.map((p) => (
              <div key={p.code} className="card p-4">
                <p className="text-sm text-muted">Paket {p.duration_hours} jam</p>
                <p className="font-display text-2xl">{rupiah(p.price)}</p>
              </div>
            ))}
          </div>

          {cam.sample_photos.length > 0 && (
            <div>
              <div className="mb-2 flex items-end justify-between gap-3">
                <h2 className="text-sm font-semibold">Hasil foto dari customer</h2>
                {cam.sample_photos_total > cam.sample_photos.length && (
                  <Link to={`/hasil-foto?kamera=${cam.id}`} className="text-sm text-accent underline">
                    Lihat semua ({cam.sample_photos_total})
                  </Link>
                )}
              </div>
              <SamplePhotoGrid
                photos={cam.sample_photos.map((p) => ({ ...p, model_name: cam.name, camera_model_id: cam.id }))}
              />
            </div>
          )}

          {cam.good_for.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold">Cocok untuk</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {cam.good_for.map((g) => (
                  <span key={g.slug} className="chip bg-accent-soft text-accent-dark">
                    {g.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <h2 className="text-sm font-semibold">Spesifikasi</h2>
            <dl className="card mt-2 divide-y divide-line">
              {specs.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="scroll-mt-20 lg:sticky lg:top-20 lg:self-start" id="sewa">
          <BookingPanel key={cam.id + sp.toString()} camera={cam} initial={initial} />
        </div>
      </div>
    </main>
  )
}
