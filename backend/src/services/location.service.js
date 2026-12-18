/**
 * Koordinat lokasi toko dari link Google Maps, supaya peta embed menunjuk titik yang tepat.
 * Link panjang berisi koordinat langsung. Link pendek (maps.app.goo.gl) diikuti redirect-nya sekali
 * saat owner menyimpan pengaturan, lalu koordinatnya disimpan (bukan setiap halaman dibuka).
 */
const PATTERNS = [
  /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/, // titik tempat (paling akurat)
  /@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/, // posisi kamera peta
  /\/search\/(-?\d{1,2}(?:\.\d+)?),\+?(-?\d{1,3}(?:\.\d+)?)/, // .../maps/search/-2.23,+113.89
  /[?&](?:q|query|ll|destination)=(-?\d{1,2}(?:\.\d+)?),(?:\+|\s)?(-?\d{1,3}(?:\.\d+)?)/,
];

/** "-2.236874,113.896944" atau null. */
export function coordsFromUrl(url) {
  if (!url) return null;
  let text = url;
  try {
    text = decodeURIComponent(url);
  } catch {
    /* biarkan apa adanya */
  }
  for (const re of PATTERNS) {
    const m = text.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return `${lat},${lng}`;
    }
  }
  return null;
}

const SHORT_HOSTS = new Set(['maps.app.goo.gl', 'goo.gl', 'g.co']);

/** Koordinat dari link apa pun; link pendek di-resolve lewat redirect (maks 3 lompatan, 5 detik). */
export async function resolveMapsCoords(url, { fetchImpl = fetch, timeoutMs = 5000 } = {}) {
  const direct = coordsFromUrl(url);
  if (direct) return direct;
  let current = url;
  for (let hop = 0; hop < 3; hop++) {
    let host;
    try {
      host = new URL(current).hostname;
    } catch {
      return null;
    }
    if (!SHORT_HOSTS.has(host)) return null;
    try {
      const res = await fetchImpl(current, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
      const next = res.headers.get('location');
      if (!next) return null;
      const found = coordsFromUrl(next);
      if (found) return found;
      current = new URL(next, current).toString();
    } catch {
      return null; // offline / timeout: peta memakai alamat
    }
  }
  return null;
}
