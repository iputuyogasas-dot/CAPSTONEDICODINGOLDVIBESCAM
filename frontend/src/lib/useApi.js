import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api'

/**
 * GET sederhana dengan state loading/error dan reload().
 * - `path` null = tidak memanggil apa-apa.
 * - `refreshKey` berubah -> muat ulang diam-diam (data lama tetap tampil),
 *   dipakai untuk update real-time tanpa kedipan loader.
 */
export function useApi(path, { params, deps = [], refreshKey } = {}) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(Boolean(path))
  const reqId = useRef(0)
  const paramsKey = JSON.stringify(params ?? {})
  const depsKey = JSON.stringify(deps)

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!path) return
      const id = ++reqId.current
      if (!silent) setLoading(true)
      try {
        const res = await api.get(path, { params: JSON.parse(paramsKey) })
        if (id === reqId.current) {
          setData(res.data)
          setError(null)
        }
      } catch (err) {
        if (id === reqId.current && !silent) setError(err)
      } finally {
        if (id === reqId.current) setLoading(false)
      }
    },
    // depsKey sengaja ikut agar reload saat deps berubah
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [path, paramsKey, depsKey],
  )

  // Sinkronisasi dengan sistem eksternal (API) — pola fetch-in-effect yang disengaja.
  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect
    load()
  }, [load])

  const firstRefresh = useRef(true)
  useEffect(() => {
    if (firstRefresh.current) {
      firstRefresh.current = false
      return
    }
    load({ silent: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey])

  return { data, error, loading, reload: load, setData }
}
