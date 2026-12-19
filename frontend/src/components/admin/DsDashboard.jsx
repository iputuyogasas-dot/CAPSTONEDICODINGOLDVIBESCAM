/**
 * Dasbor analisis & prediksi permintaan dari tim DS (Streamlit, folder oldvibescam-dashboard/),
 * disematkan lewat iframe. Parameter embed: lihat oldvibescam-dashboard/README.md.
 * Ganti URL lewat VITE_DS_DASHBOARD_URL; domain *.streamlit.app sudah diizinkan di CSP (backend/src/app.js).
 */
import { useState } from 'react'
import { Spinner } from '../ui'

const DS_DASHBOARD_URL = (import.meta.env.VITE_DS_DASHBOARD_URL || 'https://oldvibescamdashboard.streamlit.app').replace(/\/+$/, '')

const SECTIONS = [
  { value: '', label: 'Semua' },
  { value: 'prediksi', label: 'Prediksi permintaan' },
  { value: 'performa', label: 'Performa kamera' },
  { value: 'tren', label: 'Tren & pola' },
  { value: 'customer', label: 'Customer' },
]

// Selalu tema terang: warna grafik dasbor DS diatur untuk latar putih (dark_theme tidak berpengaruh).
function dsUrl(tab, embed = true) {
  const q = new URLSearchParams(embed ? { embed: 'true', embed_options: 'light_theme' } : {})
  if (tab) q.set('tab', tab)
  const qs = q.toString()
  return `${DS_DASHBOARD_URL}/${qs ? `?${qs}` : ''}`
}

export default function DsDashboard() {
  const [tab, setTab] = useState('')
  const src = dsUrl(tab)
  const [loadedSrc, setLoadedSrc] = useState(null)
  const loading = loadedSrc !== src

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Bagian dasbor">
          {SECTIONS.map((s) => (
            <button
              key={s.value || 'semua'}
              className={`rounded-full border px-3 py-1.5 text-sm ${
                tab === s.value ? 'border-forest-800 bg-forest-800 text-cream' : 'border-line bg-card text-ink-soft hover:border-ink'
              }`}
              onClick={() => setTab(s.value)}
              aria-pressed={tab === s.value}
            >
              {s.label}
            </button>
          ))}
        </div>
        <a href={dsUrl(tab, false)} target="_blank" rel="noreferrer" className="btn-outline btn-sm">
          Buka di tab baru ↗
        </a>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-line bg-card">
        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-card text-sm text-muted">
            <Spinner />
            Memuat dasbor tim DS…
          </div>
        )}
        <iframe
          key={src}
          src={src}
          title="Dasbor analisis & prediksi permintaan tim DS"
          className="block h-[78vh] min-h-[640px] w-full"
          onLoad={() => setLoadedSrc(src)}
          referrerPolicy="no-referrer"
        />
      </div>

      <p className="text-xs text-muted">
        Sumber: hasil analisis tim DS dari data form historis (diperbarui otomatis tiap ±10 menit), bukan database sistem
        ini. Dasbor gratis di Streamlit “tidur” bila 12 jam tidak dibuka. Kalau muncul layar <em>“This app has gone to
        sleep”</em>, klik tombolnya lalu tunggu ±1 menit, atau buka link-nya beberapa menit sebelum demo.
      </p>
    </div>
  )
}
