/**
 * Kompres foto di browser sebelum diunggah (T-138): sisi terpanjang maks 1600 px, kualitas 0,85.
 * JPEG tetap JPEG. PNG/WEBP disimpan sebagai WEBP supaya latar transparan (foto produk) tidak jadi putih.
 * Foto HP 5–10 MB menjadi ±300–600 KB sehingga lolos batas server 3 MB dan halaman tetap ringan (NF3).
 * File yang sudah kecil dibiarkan apa adanya.
 */
const MAX_SIDE = 1600
const QUALITY = 0.85
const SMALL_ENOUGH = 600 * 1024
export const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']

export async function compressImage(file) {
  if (!ACCEPTED.includes(file.type)) {
    throw new Error(`${file.name}: format harus JPG, PNG, atau WEBP`)
  }
  let bitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error(`${file.name}: file gambar tidak bisa dibaca`)
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  if (scale === 1 && file.size <= SMALL_ENOUGH) {
    bitmap.close?.()
    return file
  }
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  const keepAlpha = file.type !== 'image/jpeg'
  if (!keepAlpha) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  const target = keepAlpha ? 'image/webp' : 'image/jpeg'
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, target, QUALITY))
  if (!blob) throw new Error(`${file.name}: gagal mengompres foto`)
  // Browser tanpa encoder WEBP mengembalikan PNG: pakai tipe hasil sebenarnya
  const type = ACCEPTED.includes(blob.type) ? blob.type : target
  const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[type]
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + ext, { type })
}

export function formatSize(bytes) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`
}
