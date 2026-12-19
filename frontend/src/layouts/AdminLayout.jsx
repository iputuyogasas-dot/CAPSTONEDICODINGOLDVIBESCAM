import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Modal } from '../components/ui'
import { RealtimeStatus } from '../realtime/RealtimeStatus'
import ThemeToggle from '../components/ThemeToggle'
import { Logo } from '../components/brand'

const NAV = [
  { to: '/admin', label: 'Ringkasan', icon: '◎', end: true },
  { to: '/admin/booking', label: 'Booking', icon: '☰' },
  { to: '/admin/timeline', label: 'Timeline', icon: '▤' },
  { to: '/admin/booking-manual', label: 'Booking manual', icon: '+' },
  { to: '/admin/blokir', label: 'Blokir unit', icon: '⦸' },
  { to: '/admin/analitik', label: 'Analitik', icon: '◔', owner: true },
  { to: '/admin/kamera', label: 'Kamera & harga', icon: '◉', owner: true },
  { to: '/admin/unit', label: 'Unit', icon: '▣', owner: true },
  { to: '/admin/pengaturan', label: 'Pengaturan', icon: '⚙', owner: true },
  { to: '/admin/akun', label: 'Akun', icon: '☺', owner: true },
]

const MOBILE_MAIN = ['/admin', '/admin/booking', '/admin/timeline', '/admin/booking-manual']

// Menu di modal mobile (latar terang)
function navClass({ isActive }) {
  return `flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
    isActive ? 'bg-forest-800 text-cream' : 'text-ink-soft hover:bg-paper-200'
  }`
}

// Sidebar desktop (latar forest.800): aktif = forest.700 + garis kiri coral 3px
function sideClass({ isActive }) {
  return `flex items-center gap-3 rounded-r-md border-l-[3px] px-3 py-2 text-sm transition ${
    isActive
      ? 'border-coral-500 bg-forest-700 text-cream'
      : 'border-transparent text-on-dark-muted hover:bg-forest-700/60 hover:text-cream'
  }`
}

export default function AdminLayout() {
  const { user, isOwner, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const items = NAV.filter((n) => !n.owner || isOwner)
  const mobileMain = items.filter((n) => MOBILE_MAIN.includes(n.to))
  const mobileMore = items.filter((n) => !MOBILE_MAIN.includes(n.to))

  return (
    <div className="min-h-dvh md:flex">
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-forest-800 p-4 text-cream md:flex">
        <div className="mb-8 flex items-start justify-between gap-2 pl-3 pt-2">
          <Logo to="/admin" onDark tagline="Dashboard" className="h-9" />
          <ThemeToggle onDark />
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {items.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={sideClass}>
              <span className="w-4 text-center" aria-hidden="true">
                {n.icon}
              </span>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-forest-700 pt-4">
          <div className="theme-light rounded-md bg-paper-50 px-1 py-0.5">
            <RealtimeStatus />
          </div>
          <p className="mt-3 truncate px-3 text-sm font-medium">{user?.name}</p>
          <p className="px-3 text-xs text-on-dark-muted">{user?.role === 'owner' ? 'Owner' : 'Karyawan'}</p>
          <button className="btn btn-sm mt-2 w-full justify-start text-on-dark-muted hover:bg-forest-700 hover:text-cream" onClick={logout}>
            Keluar
          </button>
        </div>
      </aside>

      {/* Header mobile */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-card/95 px-4 py-3 backdrop-blur md:hidden">
        <Logo to="/admin" className="h-8" />
        <div className="flex items-center gap-2">
          <RealtimeStatus compact />
          <ThemeToggle />
        </div>
      </header>

      <main className="min-w-0 flex-1 px-4 pb-28 pt-4 md:px-8 md:pb-10 md:pt-8">
        <Outlet />
      </main>

      {/* Bottom nav mobile */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
        {mobileMain.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? 'text-accent' : 'text-muted'}`
            }
          >
            <span className="text-base" aria-hidden="true">
              {n.icon}
            </span>
            {n.label === 'Booking manual' ? 'Tambah' : n.label}
          </NavLink>
        ))}
        <button className="flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted" onClick={() => setMenuOpen(true)}>
          <span className="text-base" aria-hidden="true">
            ⋯
          </span>
          Menu
        </button>
      </nav>

      <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu">
        <div className="flex flex-col gap-1">
          {mobileMore.map((n) => (
            <NavLink key={n.to} to={n.to} className={navClass} onClick={() => setMenuOpen(false)}>
              <span className="w-4 text-center" aria-hidden="true">
                {n.icon}
              </span>
              {n.label}
            </NavLink>
          ))}
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-sm font-medium">{user?.name}</p>
          <p className="text-xs text-muted">{user?.role === 'owner' ? 'Owner' : 'Karyawan'}</p>
          <button className="btn-outline btn-sm mt-3" onClick={logout}>
            Keluar
          </button>
        </div>
      </Modal>
    </div>
  )
}
