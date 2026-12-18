// Tema light/dark. Sumber kebenaran: atribut data-theme di <html> (dipasang awal oleh /theme-init.js).
// Pilihan user disimpan di localStorage. Kalau belum pernah memilih, ikut preferensi sistem.

const KEY = 'ovc_theme'
const listeners = new Set()
const root = () => document.documentElement

export function getTheme() {
  return root().getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}

function apply(theme) {
  root().setAttribute('data-theme', theme)
  listeners.forEach((fn) => fn())
}

export function subscribeTheme(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function storedTheme() {
  try {
    const t = localStorage.getItem(KEY)
    return t === 'light' || t === 'dark' ? t : null
  } catch {
    return null
  }
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Pusat animasi: tengah tombol yang diklik, atau tengah layar kalau dipanggil tanpa event.
function originOf(event) {
  const el = event?.currentTarget
  if (el?.getBoundingClientRect) {
    const r = el.getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  }
  return [window.innerWidth / 2, window.innerHeight / 2]
}

/**
 * Ganti tema dengan transisi halus:
 * - View Transitions API (Chrome/Edge/Safari baru): tema baru terbuka sebagai lingkaran dari tombol.
 * - Browser lain: crossfade warna 450ms lewat kelas .theme-fade.
 * - prefers-reduced-motion: langsung berganti tanpa animasi.
 */
export function setTheme(theme, event) {
  if (theme === getTheme()) return
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    /* mode privat: tetap ganti tema, hanya tidak diingat */
  }

  if (reducedMotion()) return apply(theme)

  if (!document.startViewTransition) {
    const el = root()
    el.classList.add('theme-fade')
    apply(theme)
    window.setTimeout(() => el.classList.remove('theme-fade'), 500)
    return
  }

  const [x, y] = originOf(event)
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  const transition = document.startViewTransition(() => apply(theme))
  transition.ready
    .then(() => {
      root().animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 650, easing: 'cubic-bezier(0.2, 0, 0, 1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
    .catch(() => {})
}

export function toggleTheme(event) {
  setTheme(getTheme() === 'dark' ? 'light' : 'dark', event)
}

// Ikut perubahan tema sistem (selama user belum memilih sendiri) & sinkron antar tab.
if (typeof window !== 'undefined') {
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', (e) => {
    if (!storedTheme()) apply(e.matches ? 'dark' : 'light')
  })
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && (e.newValue === 'light' || e.newValue === 'dark')) apply(e.newValue)
  })
}
