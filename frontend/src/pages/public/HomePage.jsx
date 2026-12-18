/**
 * Beranda — gaya retro-editorial dari DOCS/style.json (hero, marquee, featureRow, collectionCard,
 * sectionPanel, darkFeature). Harga, jumlah unit, dan foto diambil dari katalog (bukan hardcode).
 */
import { Link } from 'react-router-dom'
import { useApi } from '../../lib/useApi'
import { assetUrl } from '../../lib/api'
import CameraCard from '../../components/CameraCard'
import { PageLoader } from '../../components/ui'
import { useMeta } from '../../lib/meta'
import { rupiahShort } from '../../lib/format'
import { Marquee, SectionHeader, Sparkle, Sunburst, TiltedPhoto } from '../../components/brand'
import { LocationMap } from '../../components/Location'
import { useLocationInfo } from '../../lib/location'

const WA_NUMBER = import.meta.env.VITE_WA_NUMBER || ''

const MARQUEE = ['Digicam', 'Mirrorless', 'Instax', 'Sewa 6 jam', 'Sewa 24 jam', 'Shoot', 'Repeat']

const FEATURES = [
  { t: 'Cek jadwal sendiri', d: 'Lihat ketersediaan per jam tanpa harus chat dulu.' },
  { t: 'Rekomendasi sesuai kebutuhan', d: 'Wisuda, konser, atau konten, pilih kamera sesuai budget.' },
  { t: 'Anti bentrok', d: 'Satu unit, satu jadwal. Tidak ada booking dobel.' },
]

const STEPS = [
  { t: 'Pilih kamera', d: 'Lihat harga, spesifikasi, dan jadwal kosong langsung di website.' },
  { t: 'Pesan jamnya', d: 'Pilih paket 6 jam atau 24 jam dan jam ambil. Jadwal bentrok otomatis ditolak.' },
  { t: 'Transfer', d: 'Bayar sebelum akhir hari pengambilan. Admin mengonfirmasi.' },
  { t: 'Ambil kamera', d: 'Datang di jam ambil dengan jaminan identitas (KTP / kartu pelajar / KTM).' },
]

const COLLECTIONS = {
  mirrorless: { n: '01', title: 'Mirrorless', accent: 'picks', body: 'Sensor APS-C, latar blur. Pas untuk wisuda & konten.' },
  digicam: { n: '02', title: 'Digicam', accent: 'crush', body: 'Warna vintage ala 2010-an. Ringkas & mudah dipakai.' },
  instant: { n: '03', title: 'Instan', accent: 'prints', body: 'Langsung cetak di film Instax. Seru untuk acara.' },
}

const hm = (t) => t.replace(':', '.')

/** Harga termurah untuk satu paket di daftar kamera. */
function minPrice(items, code) {
  const prices = (items ?? []).flatMap((c) => c.packages.filter((p) => p.code === code).map((p) => p.price))
  return prices.length ? Math.min(...prices) : null
}

function CollectionCard({ type, items, variant }) {
  const c = COLLECTIONS[type]
  const cams = items.filter((i) => i.type === type)
  const img = cams[0]?.image_url
  const from = minPrice(cams, '6h') ?? minPrice(cams, '24h')
  const fromLabel = minPrice(cams, '6h') ? '6 jam' : '24 jam'
  const dark = variant === 'forest'
  const text = (
    <div className={`flex flex-col justify-between gap-6 p-6 ${dark ? 'text-cream' : 'text-ink'}`}>
      <div>
        <p className={`eyebrow ${dark ? 'text-on-dark-muted' : 'text-ink-700'}`}>Koleksi {c.n}</p>
        <h3 className="mt-3 font-display text-display-md sm:text-[2rem]">
          {c.title} <em>{c.accent}</em>
        </h3>
        <p className={`mt-2 text-sm ${dark ? 'text-on-dark-muted' : 'text-ink-700'}`}>{c.body}</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className={`link-arrow ${dark ? 'text-cream hover:text-coral-500' : ''}`}>Lihat kamera</span>
        {from && (
          <span className="text-label font-semibold uppercase">
            {cams.length} model · mulai {rupiahShort(from)} / {fromLabel}
          </span>
        )}
      </div>
    </div>
  )

  if (variant === 'large') {
    return (
      <Link to={`/kamera?type=${type}`} className="group flex flex-col overflow-hidden rounded-lg transition hover:-translate-y-0.5">
        <div className="aspect-[4/3] flex-1 overflow-hidden bg-paper-200 md:aspect-auto md:min-h-72">
          {img && <img src={assetUrl(img)} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />}
        </div>
        <div className="theme-light bg-sky-400">{text}</div>
      </Link>
    )
  }
  return (
    <Link
      to={`/kamera?type=${type}`}
      className={`group grid overflow-hidden rounded-lg transition hover:-translate-y-0.5 sm:grid-cols-[1.1fr_1fr] ${
        dark ? 'bg-forest-800' : 'theme-light bg-mustard-500'
      }`}
    >
      {text}
      <div className="aspect-[4/3] overflow-hidden sm:aspect-auto">
        {img && <img src={assetUrl(img)} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />}
      </div>
    </Link>
  )
}

function Hero({ items, settings }) {
  const hero = items.find((c) => c.type === 'mirrorless') ?? items[0]
  const polaroid = items.find((c) => c.type === 'instant') ?? items[1]
  const units = items.reduce((s, c) => s + (c.total_units ?? 0), 0)
  const p6 = minPrice(items, '6h')
  const p24 = minPrice(items, '24h')

  return (
    <section className="overflow-hidden bg-forest-800 text-cream">
      <div className="mx-auto grid max-w-[1200px] gap-12 px-5 py-16 md:grid-cols-12 md:px-10 md:py-24">
        <div className="relative z-10 md:col-span-7">
          <p className="eyebrow text-cream">Oldvibescam / 001</p>
          <h1 className="mt-5 font-display text-display-2xl">
            Old cams.
            <br />
            New <em>vibes.</em>
          </h1>
          <p className="mt-6 max-w-[40ch] text-[1.0625rem] text-on-dark-muted">
            Sewa digicam, mirrorless, dan Instax untuk wisuda, konser, sampai foto harian. Cek jadwal kosongnya
            sendiri, tanpa menunggu balasan chat.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-6">
            <Link to="/kamera" className="btn-primary">
              Lihat katalog <span aria-hidden="true">→</span>
            </Link>
            <Link to="/rekomendasi" className="link-arrow text-cream hover:text-coral-500">
              Cari kamera yang cocok
            </Link>
          </div>
          <dl className="mt-10 flex flex-wrap gap-x-8 gap-y-3 border-t border-forest-700 pt-5 text-sm">
            {p6 && (
              <div>
                <dt className="text-eyebrow uppercase text-on-dark-muted">6 jam</dt>
                <dd className="font-display text-display-md">mulai {rupiahShort(p6)}</dd>
              </div>
            )}
            {p24 && (
              <div>
                <dt className="text-eyebrow uppercase text-on-dark-muted">24 jam</dt>
                <dd className="font-display text-display-md">mulai {rupiahShort(p24)}</dd>
              </div>
            )}
            <div>
              <dt className="text-eyebrow uppercase text-on-dark-muted">Ambil & kembali</dt>
              <dd className="font-display text-display-md">
                {hm(settings.open_time)}–{hm(settings.close_time)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Visual: sunburst + foto miring + polaroid + badge + sparkle */}
        <div className="relative mx-auto h-[340px] w-full max-w-[420px] sm:h-[420px] md:col-span-5 md:h-auto md:min-h-[440px]">
          <Sunburst className="absolute left-1/2 top-1/2 w-[115%] -translate-x-1/2 -translate-y-1/2 text-mustard-500" />
          <Sparkle className="absolute -left-2 top-6 h-8 w-8 text-coral-500" />
          <Sparkle className="absolute left-10 top-24 h-4 w-4 text-lilac-400" />
          <Sparkle className="absolute bottom-6 right-2 h-6 w-6 text-mustard-300" />
          {hero && (
            <TiltedPhoto
              src={assetUrl(hero.image_url)}
              alt={hero.name}
              rotate={6}
              className="absolute left-[18%] top-[10%] aspect-[4/5] w-[62%]"
            />
          )}
          {polaroid && (
            <div
              className="absolute bottom-[4%] left-[2%] w-[38%] rounded-sm bg-white p-1.5 pb-6 shadow-photo"
              style={{ transform: 'rotate(-6deg)' }}
            >
              <img src={assetUrl(polaroid.image_url)} alt={polaroid.name} className="aspect-square w-full object-cover" />
            </div>
          )}
          <div className="absolute right-[4%] top-[2%] flex h-[88px] w-[88px] flex-col items-center justify-center theme-light rounded-full bg-sky-400 text-center text-ink">
            <span className="text-[0.5625rem] font-semibold uppercase tracking-[0.12em]">Kamera</span>
            <span className="font-display text-[1.75rem] leading-none">{String(units).padStart(2, '0')}</span>
            <span className="text-[0.5625rem] font-semibold uppercase tracking-[0.12em]">Unit</span>
          </div>
        </div>
      </div>
    </section>
  )
}

export default function HomePage() {
  const { data, loading } = useApi('/cameras')
  const { settings } = useMeta()
  const items = data?.items ?? []

  return (
    <main>
      {loading && !data ? (
        <div className="bg-forest-800 py-24 text-cream">
          <PageLoader />
        </div>
      ) : (
        <Hero items={items} settings={settings} />
      )}

      <Marquee items={MARQUEE} />

      {/* Feature row */}
      <section className="mx-auto max-w-[1200px] px-5 md:px-10">
        <ol className="grid border-line sm:grid-cols-3">
          {FEATURES.map((f, i) => (
            <li key={f.t} className={`border-line py-8 sm:px-6 sm:first:pl-0 ${i > 0 ? 'border-t sm:border-l sm:border-t-0' : ''}`}>
              <span className="text-label font-semibold text-coral-600">{String(i + 1).padStart(2, '0')}</span>
              <p className="mt-3 font-display text-display-sm">{f.t}</p>
              <p className="mt-2 text-[0.8125rem] text-muted">{f.d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Koleksi */}
      {items.length > 0 && (
        <section className="mx-auto max-w-[1200px] px-5 py-16 md:px-10 md:py-24">
          <SectionHeader
            eyebrow="Koleksi / 002"
            title={
              <>
                Temukan kamera
                <br />
                <em>pilihanmu.</em>
              </>
            }
            aside="Tiga cara memilih: mulai dari tipe kamera dan gaya fotonya, lalu cek jadwal yang masih kosong."
          />
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <CollectionCard type="mirrorless" items={items} variant="large" />
            <div className="grid gap-4">
              <CollectionCard type="digicam" items={items} variant="mustard" />
              <CollectionCard type="instant" items={items} variant="forest" />
            </div>
          </div>
        </section>
      )}

      {/* Katalog unggulan */}
      <section className="mx-auto max-w-[1200px] px-5 md:px-10">
        <div className="theme-light panel bg-sky-400">
          <SectionHeader
            eyebrow="Katalog / 003"
            title={
              <>
                Kamera <em>pilihan.</em>
              </>
            }
            aside="Setiap kamera dengan karakternya sendiri. Status ketersediaan diperbarui langsung dari jadwal."
            className="[&_.eyebrow]:text-ink-700 [&_p.text-muted]:text-ink-700"
          />
          {loading && !data ? (
            <PageLoader />
          ) : (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {items.slice(0, 4).map((c) => (
                <CameraCard key={c.id} camera={c} />
              ))}
            </div>
          )}
          <div className="mt-8 text-center">
            <Link to="/kamera" className="btn-outline btn-sm">
              Lihat semua kamera
            </Link>
          </div>
        </div>
      </section>

      {/* Cara sewa (darkFeature) */}
      <section id="cara-sewa" className="mx-auto max-w-[1200px] scroll-mt-24 px-5 py-16 md:px-10 md:py-24">
        <div className="panel grid items-center gap-10 bg-paper-50 md:grid-cols-2">
          <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-night">
            {items[2]?.image_url && (
              <img src={assetUrl(items[2].image_url)} alt="" className="h-full w-full object-cover opacity-90 grayscale contrast-125" />
            )}
          </div>
          <div>
            <p className="eyebrow">Cara sewa / 004</p>
            <h2 className="mt-3 font-display text-display-xl">
              Sewa mudah.
              <br />
              Foto <em>puas.</em>
            </h2>
            <ol className="mt-6 space-y-4">
              {STEPS.map((s, i) => (
                <li key={s.t} className="grid grid-cols-[2rem_1fr] gap-2">
                  <span className="text-label font-semibold text-coral-600">{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <p className="font-display text-display-sm">{s.t}</p>
                    <p className="mt-1 text-[0.8125rem] text-muted">{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex flex-wrap gap-2">
              {[
                `Jeda ${Math.round(settings.buffer_minutes / 60) || 1} jam antar sewa`,
                `Buka ${hm(settings.open_time)}–${hm(settings.close_time)}`,
                'Bawa KTP / kartu pelajar',
              ].map((t) => (
                <span key={t} className="chip border border-line text-ink-700">
                  <span className="dot text-forest-700" aria-hidden="true" />
                  {t}
                </span>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/rekomendasi" className="btn-outline">
                Bantu pilihkan kamera
              </Link>
              <Link to="/cek-status" className="btn-ghost">
                Cek pesanan
              </Link>
            </div>
          </div>
        </div>
      </section>

      <LocationSection settings={settings} />
    </main>
  )
}

/** Lokasi ambil & kembali kamera (muncul setelah owner mengisi alamat di Pengaturan). */
function LocationSection({ settings }) {
  const loc = useLocationInfo()
  if (!loc.has) return null
  return (
    <section id="lokasi" className="mx-auto max-w-[1200px] scroll-mt-24 px-5 pb-16 md:px-10 md:pb-24">
      <SectionHeader
        eyebrow="Lokasi / 005"
        title={
          <>
            Ambil & kembali
            <br />
            <em>di sini.</em>
          </>
        }
        aside="Kamera diambil dan dikembalikan langsung di tempat kami, sesuai jam yang kamu pilih saat memesan."
      />
      <div className="mt-10 grid gap-6 md:grid-cols-12">
        <div className="card flex flex-col p-6 md:col-span-5">
          <p className="font-display text-display-md">{loc.name}</p>
          <p className="mt-3 whitespace-pre-line text-ink-soft">{loc.address}</p>
          {loc.note && <p className="mt-2 text-sm text-muted">Patokan: {loc.note}</p>}
          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5">
            <div>
              <dt className="text-eyebrow uppercase text-muted">Jam ambil & kembali</dt>
              <dd className="mt-1 font-display text-display-sm">
                {hm(settings.open_time)}–{hm(settings.close_time)} WIB
              </dd>
            </div>
            <div>
              <dt className="text-eyebrow uppercase text-muted">Bawa</dt>
              <dd className="mt-1 font-display text-display-sm">KTP / kartu pelajar</dd>
            </div>
          </dl>
          <div className="mt-auto flex flex-wrap items-center gap-4 pt-6">
            <a href={loc.mapsUrl} target="_blank" rel="noreferrer" className="btn-primary">
              Buka di Google Maps
            </a>
            {WA_NUMBER && (
              <a href={`https://wa.me/${WA_NUMBER}`} target="_blank" rel="noreferrer" className="link-arrow">
                Tanya arah via WhatsApp
              </a>
            )}
          </div>
        </div>
        <LocationMap loc={loc} className="aspect-[4/3] md:col-span-7 md:aspect-auto" />
      </div>
    </section>
  )
}
