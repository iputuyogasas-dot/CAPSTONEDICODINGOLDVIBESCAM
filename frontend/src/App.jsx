import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom'
import { RequireAuth } from './auth/RequireAuth'
import PublicLayout from './layouts/PublicLayout'
import LoginPage from './pages/admin/LoginPage'
import HomePage from './pages/public/HomePage'
import CatalogPage from './pages/public/CatalogPage'
import CameraDetailPage from './pages/public/CameraDetailPage'
import BookingSuccessPage from './pages/public/BookingSuccessPage'
import TrackStatusPage from './pages/public/TrackStatusPage'
import RecommendationPage from './pages/public/RecommendationPage'
import ComparePage from './pages/public/ComparePage'
import SamplePhotosPage from './pages/public/SamplePhotosPage'
import { RealtimeProvider } from './realtime/RealtimeContext'
import { PageLoader } from './components/ui'

// Dashboard dimuat terpisah (code splitting) agar customer tidak mengunduh kode admin (NF3)
const AdminLayout = lazy(() => import('./layouts/AdminLayout'))
const SummaryPage = lazy(() => import('./pages/admin/SummaryPage'))
const BookingsPage = lazy(() => import('./pages/admin/BookingsPage'))
const BookingDetailPage = lazy(() => import('./pages/admin/BookingDetailPage'))
const ManualBookingPage = lazy(() => import('./pages/admin/ManualBookingPage'))
const BlockPage = lazy(() => import('./pages/admin/BlockPage'))
const TimelinePage = lazy(() => import('./pages/admin/TimelinePage'))
const CamerasPage = lazy(() => import('./pages/admin/CamerasPage'))
const CameraEditPage = lazy(() => import('./pages/admin/CameraEditPage'))
const UnitsPage = lazy(() => import('./pages/admin/UnitsPage'))
const SettingsPage = lazy(() => import('./pages/admin/SettingsPage'))
const AccountsPage = lazy(() => import('./pages/admin/AccountsPage'))
const AnalyticsPage = lazy(() => import('./pages/admin/AnalyticsPage'))

function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-16 text-center">
      <p className="font-display text-5xl">404</p>
      <p className="mt-2 text-ink-soft">Halaman tidak ditemukan.</p>
      <Link to="/" className="btn-dark mt-6">
        Ke beranda
      </Link>
    </main>
  )
}

/** Reset scroll ke atas saat pindah halaman (bukan saat query string berubah). */
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/kamera" element={<CatalogPage />} />
            <Route path="/kamera/:id" element={<CameraDetailPage />} />
            <Route path="/pesanan/:code" element={<BookingSuccessPage />} />
            <Route path="/rekomendasi" element={<RecommendationPage />} />
            <Route path="/cek-status" element={<TrackStatusPage />} />
            <Route path="/bandingkan" element={<ComparePage />} />
          <Route path="/hasil-foto" element={<SamplePhotosPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>

          <Route path="/admin/login" element={<LoginPage />} />
          <Route path="/admin" element={<RequireAuth />}>
            <Route
              element={
                <RealtimeProvider>
                  <AdminLayout />
                </RealtimeProvider>
              }
            >
              <Route index element={<SummaryPage />} />
              <Route path="booking" element={<BookingsPage />} />
              <Route path="booking/:id" element={<BookingDetailPage />} />
              <Route path="timeline" element={<TimelinePage />} />
              <Route path="booking-manual" element={<ManualBookingPage />} />
              <Route path="blokir" element={<BlockPage />} />
              <Route element={<RequireAuth roles={['owner']} />}>
                <Route path="analitik" element={<AnalyticsPage />} />
                <Route path="kamera" element={<CamerasPage />} />
                <Route path="kamera/:id" element={<CameraEditPage />} />
                <Route path="unit" element={<UnitsPage />} />
                <Route path="pengaturan" element={<SettingsPage />} />
                <Route path="akun" element={<AccountsPage />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
