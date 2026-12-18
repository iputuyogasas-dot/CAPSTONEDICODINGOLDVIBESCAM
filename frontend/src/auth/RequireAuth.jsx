import { Navigate, Outlet, useLocation, Link } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { PageLoader } from '../components/ui'

/** Guard route dashboard. `roles` opsional: batasi ke peran tertentu (mis. ['owner']). */
export function RequireAuth({ roles }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <PageLoader />
  if (!user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) return <Forbidden />
  return <Outlet />
}

export function Forbidden() {
  return (
    <div className="card mx-auto mt-6 max-w-md px-6 py-10 text-center">
      <p className="text-4xl font-display">403</p>
      <p className="mt-2 font-semibold">Halaman ini khusus owner</p>
      <p className="mt-1 text-sm text-muted">Akun karyawan tidak punya akses ke kelola kamera, harga, pengaturan, dan akun.</p>
      <Link to="/admin" className="btn-dark mt-6">
        Kembali ke ringkasan
      </Link>
    </div>
  )
}
