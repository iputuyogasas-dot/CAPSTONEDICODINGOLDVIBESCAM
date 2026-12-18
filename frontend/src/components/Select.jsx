import { useEffect, useId, useRef, useState } from 'react'

/**
 * Dropdown bergaya (pengganti <select> bawaan, yang daftar pilihannya digambar OS dan tidak bisa diberi gaya).
 * Pola ARIA "select-only combobox": tombol + listbox. Keyboard: ↑ ↓ Home End, Enter/Spasi pilih,
 * Esc tutup, ketik huruf untuk lompat ke pilihan.
 *
 * options: [{ value, label, hint? }]
 */
export default function Select({ value, onChange, options, label, className = '', id, placeholder = 'Pilih…' }) {
  const autoId = useId()
  const baseId = id ?? autoId
  const listId = `${baseId}-list`
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const root = useRef(null)
  const list = useRef(null)
  const typed = useRef({ text: '', at: 0 })

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )
  const selected = options.find((o) => o.value === value)

  // Tutup saat klik di luar
  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (!root.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  // Pilihan aktif selalu terlihat di daftar yang bisa di-scroll
  useEffect(() => {
    if (open) list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  function openList() {
    setActive(selectedIndex)
    setOpen(true)
  }

  function choose(i) {
    const o = options[i]
    if (o) onChange(o.value)
    setOpen(false)
  }

  function onKeyDown(e) {
    const last = options.length - 1
    const keys = {
      ArrowDown: () => (open ? setActive((i) => Math.min(last, i + 1)) : openList()),
      ArrowUp: () => (open ? setActive((i) => Math.max(0, i - 1)) : openList()),
      Home: () => open && setActive(0),
      End: () => open && setActive(last),
      Enter: () => (open ? choose(active) : openList()),
      ' ': () => (open ? choose(active) : openList()),
      Escape: () => setOpen(false),
      Tab: () => open && choose(active),
    }
    if (keys[e.key]) {
      if (e.key !== 'Tab') e.preventDefault()
      keys[e.key]()
      return
    }
    // Ketik huruf/angka: lompat ke pilihan yang diawali teks itu
    if (e.key.length === 1 && /\S/.test(e.key)) {
      const now = Date.now()
      const t = typed.current
      t.text = now - t.at < 600 ? t.text + e.key.toLowerCase() : e.key.toLowerCase()
      t.at = now
      const hit = options.findIndex((o) => String(o.label).toLowerCase().replace(/^[^a-z0-9]+/, '').startsWith(t.text))
      if (hit >= 0) {
        if (open) setActive(hit)
        else onChange(options[hit].value)
      }
    }
  }

  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        type="button"
        id={baseId}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={label}
        aria-activedescendant={open ? `${baseId}-opt-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={`input flex items-center justify-between gap-2 text-left ${open ? 'border-ink ring-[3px] ring-coral-500/25' : ''}`}
      >
        <span className={`truncate ${selected ? '' : 'text-ink-400'}`}>{selected?.label ?? placeholder}</span>
        <svg
          viewBox="0 0 20 20"
          width="16"
          height="16"
          aria-hidden="true"
          className={`shrink-0 text-ink-500 transition-transform duration-200 ease-standard ${open ? 'rotate-180' : ''}`}
        >
          <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label={label}
          tabIndex={-1}
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 max-h-72 min-w-full overflow-y-auto rounded-md border border-line bg-card p-1 shadow-photo"
        >
          {options.map((o, i) => {
            const isSel = o.value === value
            return (
              <li
                key={String(o.value)}
                id={`${baseId}-opt-${i}`}
                data-index={i}
                role="option"
                aria-selected={isSel}
                onPointerEnter={() => setActive(i)}
                onPointerDown={(e) => e.preventDefault()} // tombol tetap fokus
                onClick={() => choose(i)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-sm px-3 py-2 text-sm transition-colors ${
                  i === active ? 'bg-paper-200' : ''
                } ${isSel ? 'font-semibold text-ink' : 'text-ink-soft'}`}
              >
                <span>
                  {o.label}
                  {o.hint && <span className="ml-2 text-xs font-normal text-muted">{o.hint}</span>}
                </span>
                {isSel && (
                  <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" className="shrink-0 text-coral-600">
                    <path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
