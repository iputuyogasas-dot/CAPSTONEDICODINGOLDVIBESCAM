/** Cermin dari backend/src/domain/rules.js computePrice (untuk tampilan saja; backend tetap validasi). */
export function computePrice(qty24, qty6, packages) {
  const by = Object.fromEntries(packages.map((p) => [p.code, p]))
  const p24 = by['24h']?.price ?? null
  const p6 = by['6h']?.price ?? null
  const total = qty24 * (p24 ?? 0) + qty6 * (p6 ?? 0)
  let cheaper = null
  if (qty6 > 0 && p24 !== null && p6 !== null && qty6 * p6 >= p24) {
    const alt24 = qty24 + Math.ceil((qty6 * 6) / 24)
    const altTotal = alt24 * p24
    if (altTotal <= total) cheaper = { qty_24h: alt24, qty_6h: 0, total_price: altTotal, hours: alt24 * 24 }
  }
  return { total, hours: qty24 * 24 + qty6 * 6, cheaper }
}
