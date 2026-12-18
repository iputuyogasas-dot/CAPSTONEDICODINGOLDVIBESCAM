import { createContext, useCallback, useContext, useMemo, useState } from 'react'

/** T-057 — daftar kamera yang dipilih untuk dibandingkan (maks 3), disimpan di sessionStorage. */
const KEY = 'ovc_compare'
export const MAX_COMPARE = 3
const CompareContext = createContext(null)

function read() {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.slice(0, MAX_COMPARE) : []
  } catch {
    return []
  }
}

export function CompareProvider({ children }) {
  const [items, setItems] = useState(read)

  const save = useCallback((next) => {
    setItems(next)
    try {
      sessionStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      /* storage tidak tersedia */
    }
  }, [])

  const toggle = useCallback(
    (cam) => {
      const exists = items.some((i) => i.id === cam.id)
      if (exists) save(items.filter((i) => i.id !== cam.id))
      else if (items.length < MAX_COMPARE) save([...items, { id: cam.id, name: cam.name }])
    },
    [items, save],
  )

  const value = useMemo(
    () => ({
      items,
      toggle,
      clear: () => save([]),
      has: (id) => items.some((i) => i.id === id),
      full: items.length >= MAX_COMPARE,
    }),
    [items, toggle, save],
  )
  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCompare() {
  return useContext(CompareContext)
}
