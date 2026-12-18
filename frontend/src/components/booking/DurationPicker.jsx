import { Stepper } from '../ui'
import { computePrice } from '../../lib/pricing'
import { rupiah } from '../../lib/format'

/** T-058 — Pilih kombinasi paket (24 jam + 6 jam). */
export default function DurationPicker({ packages, qty24, qty6, onChange }) {
  const has6 = packages.some((p) => p.code === '6h')
  const has24 = packages.some((p) => p.code === '24h')
  const price = computePrice(qty24, qty6, packages)
  const p = Object.fromEntries(packages.map((x) => [x.code, x.price]))

  return (
    <div className="space-y-3">
      {has24 && (
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Paket 24 jam</p>
            <p className="text-xs text-muted">{rupiah(p['24h'])} / paket</p>
          </div>
          <Stepper
            label="paket 24 jam"
            value={qty24}
            max={7}
            min={qty6 > 0 ? 0 : 1}
            onChange={(v) => onChange({ qty24: v, qty6 })}
          />
        </div>
      )}
      {has6 && (
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Paket 6 jam</p>
            <p className="text-xs text-muted">{rupiah(p['6h'])} / paket</p>
          </div>
          <Stepper
            label="paket 6 jam"
            value={qty6}
            max={4}
            min={qty24 > 0 || !has24 ? 0 : 1}
            onChange={(v) => onChange({ qty24, qty6: v })}
          />
        </div>
      )}
      <div className="flex items-center justify-between rounded-xl bg-paper px-3 py-2 text-sm">
        <span>
          Total durasi <strong>{price.hours} jam</strong>
        </span>
        <strong>{rupiah(price.total)}</strong>
      </div>
      {price.cheaper && (
        <div className="rounded-xl border border-warn/30 bg-warn-soft px-3 py-2 text-sm text-warn">
          <p>
            Paket {price.cheaper.qty_24h === 1 ? '24 jam' : `${price.cheaper.qty_24h} × 24 jam`} lebih hemat:{' '}
            <strong>{rupiah(price.cheaper.total_price)}</strong> untuk {price.cheaper.hours} jam.
          </p>
          <button
            type="button"
            className="mt-1 font-semibold underline"
            onClick={() => onChange({ qty24: price.cheaper.qty_24h, qty6: 0 })}
          >
            Pakai paket ini
          </button>
        </div>
      )}
    </div>
  )
}
