import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { CompareProvider, useCompare } from '../lib/compare'
import AssistantChat from '../components/AssistantChat'
import { Logo } from '../components/brand'
import ThemeToggle from '../components/ThemeToggle'
import { useLocationInfo } from '../lib/location'

function CompareBar() {
  const compare = useCompare()
  const { pathname } = useLocation()
  if (!compare.items.length || pathname === '/bandingkan') return null
  return (
    <div className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-lg bg-forest-800 px-4 py-3 text-sm text-cream shadow-photo">
      <span className="min-w-0 truncate">
        Bandingkan ({compare.items.length}/3): {compare.items.map((i) => i.name).join(', ')}
      </span>
      <div className="flex shrink-0 gap-2">
        <button className="text-xs opacity-70 hover:opacity-100" onClick={compare.clear}>
          Hapus
        </button>
        <Link
          to={`/bandingkan?ids=${compare.items.map((i) => i.id).join(',')}`}
          className={`btn-primary btn-sm ${compare.items.length < 2 ? 'pointer-events-none opacity-50' : ''}`}
        >
          Bandingkan
        </Link>
      </div>
    </div>
  )
}

const WA_NUMBER = import.meta.env.VITE_WA_NUMBER || ''
const IG_URL = import.meta.env.VITE_IG_URL || ''
const YEAR = new Date().getFullYear()

const NAV = [
  { to: '/kamera', label: 'Katalog' },
  { to: '/rekomendasi', label: 'Rekomendasi' },
  { to: '/hasil-foto', label: 'Hasil foto' },
  { to: '/cek-status', label: 'Cek pesanan' },
]

const navLink = ({ isActive }) =>
  `relative py-1 text-[0.8125rem] font-medium transition hover:text-coral-600 ${
    isActive ? 'text-ink after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:bg-coral-500' : 'text-ink-700'
  }`

export default function PublicLayout() {
  const [open, setOpen] = useState(false)
  const loc = useLocationInfo()

  return (
    <CompareProvider>
      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
          <div className="mx-auto flex h-[72px] max-w-[1200px] items-center justify-between gap-6 px-5 md:px-10">
            <Logo onClick={() => setOpen(false)} className="h-10 md:h-11" />
            <nav className="hidden items-center gap-8 md:flex">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} className={navLink}>
                  {n.label}
                </NavLink>
              ))}
            </nav>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <Link to="/kamera" className="btn-primary btn-sm hidden md:inline-flex">
                Sewa kamera
              </Link>
              <button
                className="btn-ghost btn-sm md:hidden"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-label="Menu"
              >
                {open ? '✕' : '☰'}
              </button>
            </div>
          </div>
          {open && (
            <nav className="border-t border-line px-5 pb-4 pt-2 md:hidden">
              {NAV.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `block border-b border-line py-3 font-display text-display-sm ${isActive ? 'text-coral-600' : 'text-ink'}`
                  }
                >
                  {n.label}
                </NavLink>
              ))}
              <Link to="/kamera" onClick={() => setOpen(false)} className="btn-primary mt-4 w-full">
                Sewa kamera
              </Link>
            </nav>
          )}
        </header>

        <div className="flex-1">
          <Outlet />
        </div>

        <footer className="mt-16 bg-forest-800 text-cream">
          <div className="mx-auto max-w-[1200px] px-5 py-14 md:px-10">
            <div className="grid gap-10 md:grid-cols-12">
              <div className="md:col-span-7">
                <p className="font-display text-display-lg">
                  Shoot. Return. <em>repeat.</em>
                </p>
                <p className="mt-4 max-w-[40ch] text-on-dark-muted">
                  Sewa digicam, mirrorless, dan Instax per 6 atau 24 jam. Ambil & kembali 06.00–24.00 WIB.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-6 text-sm md:col-span-5">
                <div>
                  <p className="eyebrow text-on-dark-muted">Jelajahi</p>
                  <ul className="mt-3 space-y-2">
                    {NAV.map((n) => (
                      <li key={n.to}>
                        <Link to={n.to} className="hover:text-coral-500">
                          {n.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="eyebrow text-on-dark-muted">Hubungi</p>
                  <ul className="mt-3 space-y-2">
                    {loc.has && (
                      <li className="pb-1">
                        <a href={loc.mapsUrl} target="_blank" rel="noreferrer" className="block hover:text-coral-500">
                          <span className="block font-medium">{loc.name}</span>
                          <span className="block whitespace-pre-line text-on-dark-muted">{loc.address}</span>
                        </a>
                      </li>
                    )}
                    {WA_NUMBER && (
                      <li>
                        <a className="hover:text-coral-500" href={`https://wa.me/${WA_NUMBER}`} target="_blank" rel="noreferrer">
                          WhatsApp
                        </a>
                      </li>
                    )}
                    {IG_URL && (
                      <li>
                        <a className="hover:text-coral-500" href={IG_URL} target="_blank" rel="noreferrer">
                          Instagram
                        </a>
                      </li>
                    )}
                    <li>
                      <Link to="/admin/login" className="text-on-dark-muted hover:text-coral-500">
                        Masuk admin
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
            <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-forest-700 pt-6 text-xs text-on-dark-muted">
              <Logo onDark className="h-9" />
              <p>© {YEAR} Oldvibescam · Capstone A26-CS224</p>
            </div>
          </div>
        </footer>
        <CompareBar />
        <AssistantChat />
      </div>
    </CompareProvider>
  )
}
