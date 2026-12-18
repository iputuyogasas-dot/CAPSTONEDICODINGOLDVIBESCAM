import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, assetUrl, errorMessage } from '../../lib/api'
import { SamplePhotoGrid } from '../../components/SamplePhotos'
import { Alert, EmptyState, PageLoader, Spinner } from '../../components/ui'

const PAGE = 24 // foto per muat di tampilan satu kamera
const PREVIEW = 8 // foto per kamera di tampilan "Semua"
const TYPE_LABEL = { mirrorless: 'Mirrorless', digicam: 'Digicam', instant: 'Instan' }

const chipCls = (active) =>
  `chip shrink-0 border px-3 py-1.5 text-sm transition ${
    active ? 'border-forest-800 bg-forest-800 text-cream' : 'border-line bg-card text-ink-soft hover:border-ink'
  }`

/** Kepala bagian per kamera: foto kamera, nama, tipe, jumlah foto, aksi. */
function CameraHeader({ cam, count, onSeeAll }) {
  return (
    <div className="flex flex-wrap items-center gap-4 border-b border-line pb-4">
      <Link to={`/kamera/${cam.id}`} className="shrink-0 overflow-hidden rounded-md border border-line bg-card">
        {cam.image_url ? (
          <img src={assetUrl(cam.image_url)} alt="" className="h-16 w-20 object-cover" />
        ) : (
          <div className="h-16 w-20 bg-paper-200" />
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <p className="eyebrow">
          {TYPE_LABEL[cam.type] ?? cam.type} · {count} foto
        </p>
        <h2 className="mt-1 font-display text-display-md">{cam.name}</h2>
      </div>
      <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-end">
        {onSeeAll ? (
          <button className="link-arrow" onClick={onSeeAll}>
            Lihat semua ({count})
          </button>
        ) : (
          <span />
        )}
        <Link to={`/kamera/${cam.id}#sewa`} className="btn-primary btn-sm">
          Sewa kamera ini
        </Link>
      </div>
    </div>
  )
}

/** T-137 — Galeri hasil foto customer, dikelompokkan per kamera. */
export default function SamplePhotosPage() {
  const [sp, setSp] = useSearchParams()
  const cameraId = sp.get('kamera') ?? ''
  // groups: [{ cam, count, photos }] untuk tampilan "Semua"; items/total untuk tampilan satu kamera
  const [state, setState] = useState({ groups: [], items: [], total: 0, cameras: [], loading: true, more: false, error: null })
  const [catalog, setCatalog] = useState(null) // info kamera (foto, tipe) dari katalog publik

  useEffect(() => {
    let alive = true
    api
      .get('/cameras')
      .then((r) => alive && setCatalog(Object.fromEntries(r.data.items.map((c) => [String(c.id), c]))))
      .catch(() => alive && setCatalog({}))
    return () => {
      alive = false
    }
  }, [])

  const fetchPhotos = (params) => api.get('/sample-photos', { params }).then((r) => r.data)

  useEffect(() => {
    let alive = true
    setState((s) => ({ ...s, loading: true, error: null }))
    ;(async () => {
      if (cameraId) {
        const d = await fetchPhotos({ limit: PAGE, offset: 0, camera_model_id: cameraId })
        return { groups: [], items: d.items, total: d.total, cameras: d.cameras }
      }
      // "Semua": ambil daftar kamera + jumlah foto, lalu pratinjau tiap kamera secara paralel
      const head = await fetchPhotos({ limit: 1, offset: 0 })
      const withPhotos = head.cameras.filter((c) => c.count > 0)
      const previews = await Promise.all(
        withPhotos.map((c) => fetchPhotos({ limit: PREVIEW, offset: 0, camera_model_id: c.camera_model_id })),
      )
      const groups = withPhotos.map((c, i) => ({ id: c.camera_model_id, name: c.name, count: c.count, photos: previews[i].items }))
      return { groups, items: [], total: head.total, cameras: head.cameras }
    })()
      .then((d) => alive && setState({ ...d, loading: false, more: false, error: null }))
      .catch((error) => alive && setState((s) => ({ ...s, loading: false, error })))
    return () => {
      alive = false
    }
  }, [cameraId])

  async function loadMore() {
    setState((s) => ({ ...s, more: true }))
    try {
      const d = await fetchPhotos({ limit: PAGE, offset: state.items.length, camera_model_id: cameraId })
      setState((s) => ({ ...s, items: [...s.items, ...d.items], total: d.total, more: false }))
    } catch (error) {
      setState((s) => ({ ...s, more: false, error }))
    }
  }

  const pick = (id) => {
    setSp(id ? { kamera: String(id) } : {}, { replace: true })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const camInfo = (id, name) => catalog?.[String(id)] ?? { id, name, type: null, image_url: null }

  const withPhotos = state.cameras.filter((c) => c.count > 0)
  const totalAll = state.cameras.reduce((n, c) => n + c.count, 0)
  const selected = state.cameras.find((c) => String(c.camera_model_id) === cameraId)

  return (
    <main className="mx-auto max-w-[1200px] px-5 py-10 md:px-10">
      <p className="eyebrow">Galeri</p>
      <h1 className="mt-3 font-display text-display-lg">
        Hasil foto <em>customer.</em>
      </h1>
      <p className="mt-3 max-w-[60ch] text-muted">
        Jepretan asli customer Oldvibescam, dikelompokkan per kamera. Ketuk foto untuk melihat lebih besar.
      </p>

      {withPhotos.length > 0 && (
        <div className="-mx-5 mt-6 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:flex-wrap md:px-0">
          <button onClick={() => pick(null)} className={chipCls(!cameraId)}>
            Semua kamera ({totalAll})
          </button>
          {withPhotos.map((c) => (
            <button
              key={c.camera_model_id}
              onClick={() => pick(c.camera_model_id)}
              className={chipCls(cameraId === String(c.camera_model_id))}
            >
              {c.name} ({c.count})
            </button>
          ))}
        </div>
      )}

      <div className="mt-8">
        {state.loading ? (
          <PageLoader />
        ) : state.error ? (
          <Alert tone="error">{errorMessage(state.error)}</Alert>
        ) : cameraId ? (
          // ── Satu kamera: semua fotonya ──
          <section className="space-y-5">
            <CameraHeader
              cam={camInfo(cameraId, selected?.name ?? 'Kamera')}
              count={state.total}
            />
            {state.items.length === 0 ? (
              <EmptyState
                title="Belum ada hasil foto"
                action={
                  <button className="btn-dark" onClick={() => pick(null)}>
                    Lihat semua kamera
                  </button>
                }
              >
                Belum ada hasil foto untuk {selected?.name ?? 'kamera ini'}.
              </EmptyState>
            ) : (
              <>
                <SamplePhotoGrid photos={state.items} className="grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" />
                {state.items.length < state.total && (
                  <div className="text-center">
                    <button className="btn-outline" onClick={loadMore} disabled={state.more}>
                      {state.more && <Spinner className="h-4 w-4" />} Muat lagi ({state.total - state.items.length})
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        ) : state.groups.length === 0 ? (
          <EmptyState
            title="Belum ada hasil foto"
            action={
              <Link to="/kamera" className="btn-dark">
                Lihat katalog
              </Link>
            }
          >
            Hasil foto dari customer akan tampil di sini.
          </EmptyState>
        ) : (
          // ── Semua: satu bagian per kamera ──
          <div className="space-y-14">
            {state.groups.map((g) => (
              <section key={g.id} className="space-y-5" aria-label={`Hasil foto ${g.name}`}>
                <CameraHeader
                  cam={camInfo(g.id, g.name)}
                  count={g.count}
                  onSeeAll={g.count > g.photos.length ? () => pick(g.id) : null}
                />
                <SamplePhotoGrid photos={g.photos} className="grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" />
              </section>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
