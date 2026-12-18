import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'

const ToastContext = createContext(null)

const TONE = {
  ok: 'border-ok/30 bg-ok-soft text-ok',
  error: 'border-bad/30 bg-bad-soft text-bad',
  info: 'border-line bg-card text-ink',
  new: 'border-accent/40 bg-accent-soft text-accent-dark',
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const idRef = useRef(0)

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const show = useCallback(
    (message, { tone = 'info', title, duration = 4000, action } = {}) => {
      const id = ++idRef.current
      setToasts((t) => [...t.slice(-3), { id, message, tone, title, action }])
      if (duration) setTimeout(() => dismiss(id), duration)
      return id
    },
    [dismiss],
  )

  const value = useMemo(
    () => ({
      show,
      success: (m, o) => show(m, { ...o, tone: 'ok' }),
      error: (m, o) => show(m, { ...o, tone: 'error', duration: 6000 }),
    }),
    [show],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3 sm:inset-x-auto sm:right-4 sm:top-4 sm:items-end"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto w-full max-w-sm rounded-xl border px-4 py-3 text-sm shadow-lg ${TONE[t.tone]}`}
            role="status"
          >
            <div className="flex items-start gap-3">
              <div className="flex-1">
                {t.title && <p className="font-semibold">{t.title}</p>}
                <p>{t.message}</p>
                {t.action && (
                  <button
                    className="mt-1 font-semibold underline"
                    onClick={() => {
                      t.action.onClick()
                      dismiss(t.id)
                    }}
                  >
                    {t.action.label}
                  </button>
                )}
              </div>
              <button className="opacity-60 hover:opacity-100" onClick={() => dismiss(t.id)} aria-label="Tutup">
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  return useContext(ToastContext)
}
