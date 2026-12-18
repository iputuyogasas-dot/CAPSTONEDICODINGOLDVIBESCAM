import { useId, useSyncExternalStore } from 'react'
import { getTheme, subscribeTheme, toggleTheme } from '../lib/theme'

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315]

/** Tombol bulat light/dark. `onDark` untuk dipasang di atas latar forest (sidebar admin). */
export default function ThemeToggle({ onDark = false, className = '' }) {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => 'light')
  const maskId = useId()
  const dark = theme === 'dark'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
      title={dark ? 'Mode terang' : 'Mode gelap'}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition duration-200 ease-standard ${
        onDark
          ? 'border-forest-700 text-cream hover:border-cream/60 hover:bg-forest-700'
          : 'border-line text-ink hover:border-ink hover:bg-paper-200'
      } ${className}`}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" className="theme-icon" aria-hidden="true">
        <mask id={maskId}>
          <rect width="24" height="24" fill="white" />
          <circle className="moon-cut" cx="25" cy="7" r="6" fill="black" />
        </mask>
        <circle className="sun-core" cx="12" cy="12" r="5" fill="currentColor" mask={`url(#${maskId})`} />
        <g className="sun-rays" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {RAYS.map((deg) => (
            <line key={deg} x1="12" y1="2" x2="12" y2="4" transform={`rotate(${deg} 12 12)`} />
          ))}
        </g>
      </svg>
    </button>
  )
}
