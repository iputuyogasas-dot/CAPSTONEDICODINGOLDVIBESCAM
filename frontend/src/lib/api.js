import axios from 'axios'

const TOKEN_KEY = 'ovc_token'

// Hanya terima path absolut ('/api') atau URL http(s). Nilai lain (mis. path Windows hasil
// konversi Git Bash: 'C:/Program Files/Git/api') diabaikan dan kembali ke '/api'.
const RAW_API_URL = import.meta.env.VITE_API_URL
export const API_URL = /^(\/|https?:\/\/)/.test(RAW_API_URL ?? '') ? RAW_API_URL : '/api'
/** Origin backend (untuk /uploads & socket). Kosong = origin yang sama (dev via proxy Vite). */
export const BACKEND_ORIGIN = API_URL.startsWith('http') ? new URL(API_URL).origin : ''

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}
export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* storage tidak tersedia */
  }
}

export const api = axios.create({ baseURL: API_URL, timeout: 15000 })

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

const unauthorizedListeners = new Set()
export function onUnauthorized(fn) {
  unauthorizedListeners.add(fn)
  return () => unauthorizedListeners.delete(fn)
}

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status
    const url = error.config?.url ?? ''
    if (status === 401 && url.startsWith('/admin')) {
      setToken(null)
      unauthorizedListeners.forEach((fn) => fn())
    }
    return Promise.reject(error)
  },
)

/** Ambil pesan error yang ramah dari respons API. */
export function errorMessage(err, fallback = 'Terjadi kesalahan. Coba lagi.') {
  if (!err?.response) return 'Tidak bisa terhubung ke server. Periksa koneksi internet.'
  return err.response.data?.error?.message || fallback
}

export function errorData(err) {
  return err?.response?.data?.error ?? null
}

/** URL gambar: path /uploads diarahkan ke backend saat FE & BE beda domain. */
export function assetUrl(url) {
  if (!url) return ''
  if (url.startsWith('/uploads')) return `${BACKEND_ORIGIN}${url}`
  return url
}
