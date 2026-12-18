import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, assetUrl, errorMessage } from '../../lib/api'
import { rupiah, TYPE_LABEL } from '../../lib/format'
import { useCompare } from '../../lib/compare'
import { Alert, EmptyState, PageLoader } from '../../components/ui'

const ROWS = [
  ['Tipe', (c) => TYPE_LABEL[c.type]],
  ['Resolusi', (c) => (c.resolution_mp ? `${c.resolution_mp} MP` : '-')],
  ['Sensor', (c) => c.sensor ?? '-'],
  ['Video', (c) => c.video_capability ?? 'Tidak ada'],
  ['Paket 6 jam', (c) => price(c, '6h')],
  ['Paket 24 jam', (c) => price(c, '24h')],
  ['Cocok untuk', (c) => (c.good_for.length ? c.good_for.map((g) => g.name).join(', ') : '-')],
  ['Jumlah unit', (c) => c.total_units],
]

function price(c, code) {
  const p = c.packages.find((x) => x.code === code)
  return p ? rupiah(p.price) : '–'
}

/** T-057 — Perbandingan 2–3 kamera berdampingan (F1.6). */
export default function ComparePage() {
  const [sp] = useSearchParams()
  const compare = useCompare()
  const ids = (sp.get('ids') ?? compare.items.map((i) => i.id).join(','))
    .split(',')
    .map(Number)
    .filter(Boolean)
    .slice(0, 3)
  const key = ids.join(',')
  const [state, setState] = useState({ loading: true, cams: [], error: null })

  useEffect(() => {
    let alive = true
    const list = key ? key.split(',') : []
    Promise.all(list.map((id) => api.get(`/cameras/${id}`).then((r) => r.data)))
      .then((cams) => alive && setState({ loading: false, cams, error: null }))
      .catch((error) => alive && setState({ loading: false, cams: [], error }))
    return () => {
      alive = false
    }
  }, [key])

  if (!ids.length)
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <EmptyState title="Belum ada kamera yang dipilih" action={<Link to="/kamera" className="btn-dark">Pilih di katalog</Link>}>
          Tekan “Bandingkan” di kartu kamera (maksimal 3).
        </EmptyState>
      </main>
    )
  if (state.loading) return <PageLoader />
  if (state.error)
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <Alert tone="error">{errorMessage(state.error)}</Alert>
      </main>
    )

  const cams = state.cams
  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-display-lg">Bandingkan kamera</h1>
        <Link to="/kamera" className="text-sm text-accent underline">
          ← Kembali ke katalog
        </Link>
      </div>
      <div className="-mx-4 mt-6 overflow-x-auto px-4">
        <table className="w-full min-w-[36rem] table-fixed border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="w-28 sm:w-36" />
              {cams.map((c) => (
                <th key={c.id} className="px-2 pb-3 text-left align-top font-normal">
                  <div className="card overflow-hidden">
                    <img src={assetUrl(c.images[0]?.url)} alt={c.name} className="aspect-[4/3] w-full bg-paper object-cover" />
                    <div className="p-3">
                      <p className="font-semibold">{c.name}</p>
                      <Link to={`/kamera/${c.id}#sewa`} className="btn-primary btn-sm mt-2 w-full">
                        Sewa
                      </Link>
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([label, fn], i) => (
              <tr key={label} className={i % 2 ? '' : 'bg-card'}>
                <th className="rounded-l-lg px-3 py-2.5 text-left align-top font-medium text-muted">{label}</th>
                {cams.map((c) => (
                  <td key={c.id} className="px-3 py-2.5 align-top last:rounded-r-lg">
                    {fn(c)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  )
}
