import { useEffect } from 'react'
import { STATUS_LABEL, STATUS_STYLE } from '../lib/format'

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity=".2" strokeWidth="4" />
      <path d="M22 12a10 10 0 0 1-10 10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}

export function PageLoader({ label = 'Memuat...' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-muted" role="status">
      <Spinner /> <span className="text-sm">{label}</span>
    </div>
  )
}

const ALERT_STYLE = {
  error: 'border-bad/30 bg-bad-soft text-bad',
  warn: 'border-warn/30 bg-warn-soft text-warn',
  ok: 'border-ok/30 bg-ok-soft text-ok',
  info: 'border-info/30 bg-info-soft text-info',
}

export function Alert({ tone = 'info', title, children, className = '' }) {
  return (
    <div className={`rounded-xl border px-4 py-3 text-sm ${ALERT_STYLE[tone]} ${className}`} role="alert">
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={title ? 'mt-1' : ''}>{children}</div>}
    </div>
  )
}

export function StatusBadge({ status, late }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      <span className={`chip ${STATUS_STYLE[status] ?? 'bg-line'}`}>
        <span className="dot" aria-hidden="true" />
        {STATUS_LABEL[status] ?? status}
      </span>
      {late && (
        <span className="chip bg-coral-500 text-night">
          <span className="dot" aria-hidden="true" />
          Terlambat
        </span>
      )}
    </span>
  )
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="card px-6 py-12 text-center">
      <p className="font-display text-lg">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer, size = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-night/50" onClick={onClose} />
      <div
        className={`relative max-h-[92vh] w-full ${size} overflow-y-auto rounded-t-2xl bg-card shadow-xl sm:rounded-xl`}
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-line bg-card px-5 py-4">
          <h2 className="font-semibold">{title}</h2>
          <button className="btn-ghost btn-sm" onClick={onClose} aria-label="Tutup">
            ✕
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, error, hint, children, htmlFor }) {
  return (
    <div>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {error && <p className="field-error">{error}</p>}
    </div>
  )
}

export function Stepper({ value, onChange, min = 0, max = 30, label, disabled }) {
  return (
    <div className="inline-flex items-center rounded-xl border border-line bg-card">
      <button
        type="button"
        className="h-10 w-10 text-lg disabled:opacity-30"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
        aria-label={`Kurangi ${label}`}
      >
        −
      </button>
      <span className="w-8 text-center font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="h-10 w-10 text-lg disabled:opacity-30"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        aria-label={`Tambah ${label}`}
      >
        +
      </button>
    </div>
  )
}
