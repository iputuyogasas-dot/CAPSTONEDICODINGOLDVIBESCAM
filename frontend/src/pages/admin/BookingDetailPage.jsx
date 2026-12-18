import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApi } from '../../lib/useApi'
import { errorMessage } from '../../lib/api'
import { useRealtime } from '../../realtime/RealtimeContext'
import { rupiah, durationLabel, DEPOSIT_LABEL, SOURCE_LABEL, STATUS_LABEL } from '../../lib/format'
import { fmtDateTime, fmtEnd, fmtDateTimeShort } from '../../lib/time'
import { Alert, PageLoader, StatusBadge } from '../../components/ui'
import { StatusActions, ExtendModal, MoveUnitModal } from '../../components/admin/BookingActions'

function waLink(phone, code) {
  const text = encodeURIComponent(`Halo, ini admin Oldvibescam terkait pesanan ${code}.`)
  return `https://wa.me/${phone}?text=${text}`
}

/** T-086 detail booking + aksi status + riwayat, T-088 perpanjang & pindah unit. */
export default function BookingDetailPage() {
  const { id } = useParams()
  const { version } = useRealtime()
  const { data, error, loading, reload } = useApi(`/admin/bookings/${id}`, { refreshKey: version })
  const [modal, setModal] = useState(null)

  if (loading && !data) return <PageLoader />
  if (error)
    return (
      <div className="space-y-4">
        <Alert tone="error">{errorMessage(error)}</Alert>
        <Link to="/admin/booking" className="btn-outline">
          ← Daftar booking
        </Link>
      </div>
    )

  const b = data.booking
  const isBlock = b.source === 'block'
  const canExtend = ['MENUNGGU_PEMBAYARAN', 'DIKONFIRMASI', 'SEDANG_DISEWA'].includes(b.status) && !isBlock
  const canMove = ['MENUNGGU_PEMBAYARAN', 'DIKONFIRMASI', 'SEDANG_DISEWA', 'BLOKIR'].includes(b.status)
  const refresh = () => reload({ silent: true })

  const rows = isBlock
    ? [
        ['Unit', `${b.unit_code} · ${b.model_name}`],
        ['Mulai', fmtDateTime(b.start_at)],
        ['Selesai', `${fmtEnd(b.end_at)} WIB`],
        ['Alasan', b.notes || '-'],
        ['Dibuat oleh', b.created_by_name ?? '-'],
      ]
    : [
        ['Kamera', b.model_name],
        ['Unit', `${b.unit_code}${b.unit_color ? ` (${b.unit_color})` : ''}`],
        ['Durasi', durationLabel(b.qty_24h, b.qty_6h)],
        ['Ambil', fmtDateTime(b.start_at)],
        ['Kembali', `${fmtEnd(b.end_at)} WIB`],
        [
          'Harga',
          [
            b.qty_24h ? `${b.qty_24h} × ${rupiah(b.price_24h_snapshot)}` : null,
            b.qty_6h ? `${b.qty_6h} × ${rupiah(b.price_6h_snapshot)}` : null,
          ]
            .filter(Boolean)
            .join(' + '),
        ],
        ['Total', rupiah(b.total_price)],
        ['Sumber', `${SOURCE_LABEL[b.source]}${b.created_by_name ? ` · ${b.created_by_name}` : ''}`],
        ['Batas bayar', b.expires_at ? fmtDateTime(b.expires_at) : '-'],
        ['Jaminan', b.deposit_type ? DEPOSIT_LABEL[b.deposit_type] : '-'],
        ['Diambil', b.picked_up_at ? fmtDateTime(b.picked_up_at) : '-'],
        ['Dikembalikan', b.returned_at ? fmtDateTime(b.returned_at) : '-'],
      ]

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link to="/admin/booking" className="text-sm text-muted hover:text-ink">
        ← Daftar booking
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-sm text-muted">{b.booking_code}</p>
          <h1 className="font-display text-2xl">{isBlock ? 'Blokir unit' : b.customer_name}</h1>
        </div>
        <StatusBadge status={b.status} late={b.is_late} />
      </div>

      {b.is_late && (
        <Alert tone="error" title="Terlambat dikembalikan">
          Seharusnya kembali {fmtDateTimeShort(b.end_at)}. Perpanjang jam kembali atau pindahkan booking berikutnya.
        </Alert>
      )}
      {b.is_unpaid_past_pickup && (
        <Alert tone="warn" title="Belum dibayar dan sudah lewat jam ambil">
          Tolak untuk melepas slot, atau konfirmasi bila pembayaran sudah masuk.
        </Alert>
      )}

      <div className="card space-y-3 p-4">
        <StatusActions booking={b} onDone={refresh} />
        {(canExtend || canMove) && (
          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            {canExtend && (
              <button className="btn-outline btn-sm" onClick={() => setModal('extend')}>
                Perpanjang jam kembali
              </button>
            )}
            {canMove && data.model_units.length > 1 && (
              <button className="btn-outline btn-sm" onClick={() => setModal('move')}>
                Pindah unit
              </button>
            )}
          </div>
        )}
        {!b.allowed_actions.length && !canExtend && (
          <p className="text-sm text-muted">Booking ini sudah final ({STATUS_LABEL[b.status].toLowerCase()}).</p>
        )}
      </div>

      {!isBlock && (
        <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-xs text-muted">WhatsApp</p>
            <p className="font-medium tabular-nums">+{b.customer_phone}</p>
          </div>
          <a className="btn-outline btn-sm" href={waLink(b.customer_phone, b.booking_code)} target="_blank" rel="noreferrer">
            Chat WhatsApp
          </a>
        </div>
      )}

      <dl className="card divide-y divide-line">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right">{v}</dd>
          </div>
        ))}
        {b.notes && !isBlock && (
          <div className="px-4 py-2.5 text-sm">
            <dt className="text-muted">Catatan</dt>
            <dd className="mt-1 whitespace-pre-line">{b.notes}</dd>
          </div>
        )}
      </dl>

      <section className="card">
        <h2 className="border-b border-line px-4 py-3 text-sm font-semibold">Riwayat</h2>
        <ol className="divide-y divide-line">
          {data.logs.map((l) => (
            <li key={l.id} className="px-4 py-3 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <span>
                  {l.from_status === l.to_status
                    ? l.note
                    : l.from_status
                      ? `${STATUS_LABEL[l.from_status] ?? l.from_status} → ${STATUS_LABEL[l.to_status] ?? l.to_status}`
                      : `Dibuat · ${STATUS_LABEL[l.to_status] ?? l.to_status}`}
                </span>
                <span className="text-xs text-muted">{fmtDateTimeShort(l.changed_at)}</span>
              </div>
              <p className="text-xs text-muted">
                oleh {l.changed_by_name}
                {l.note && l.from_status !== l.to_status ? ` · ${l.note}` : ''}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {modal === 'extend' && <ExtendModal booking={b} open onClose={() => setModal(null)} onDone={refresh} />}
      {modal === 'move' && (
        <MoveUnitModal booking={b} units={data.model_units} open onClose={() => setModal(null)} onDone={refresh} />
      )}
    </div>
  )
}
