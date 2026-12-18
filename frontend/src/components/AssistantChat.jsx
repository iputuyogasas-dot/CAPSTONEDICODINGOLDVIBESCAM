/**
 * T-141 — Widget asisten chat (fitur B kontrak AE): gelembung pesan, tombol balasan cepat,
 * kartu rekomendasi + "Sewa kamera ini", pilih jadwal (aksi pilih_tanggal), dan tombol ke admin
 * (aksi teruskan_ke_admin). Server tidak menyimpan percakapan; konteks disimpan di sessionStorage.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { assetUrl, errorMessage } from '../lib/api'
import { sendChat, useAssistantStatus, bookingLinkFromCard } from '../lib/assistant'
import { useMeta, timeOptions } from '../lib/meta'
import { useCompare } from '../lib/compare'
import { rupiah, durationLabel } from '../lib/format'
import { combineIso, fmtDate, fmtTime, nowWib } from '../lib/time'
import { Spinner } from './ui'

const STORE_KEY = 'ovc_assistant_v1'
const WA_NUMBER = import.meta.env.VITE_WA_NUMBER || ''
const IG_URL = import.meta.env.VITE_IG_URL || ''

const GREETING = {
  role: 'asisten',
  text: 'Halo kak! 👋 Aku asisten Oldvibescam. Ceritain acaranya, gaya foto, durasi, dan budget — nanti aku pilihkan kameranya. Mau tanya harga atau syarat sewa juga boleh.',
  quick: ['Rekomendasi kamera', 'Lihat harga sewa', 'Syarat sewa'],
}

function loadState() {
  try {
    const s = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? 'null')
    if (s?.messages?.length) return s
  } catch {
    /* abaikan */
  }
  return { messages: [GREETING], konteks: null, startAt: null }
}

function RecCard({ r, onNavigate }) {
  return (
    <article className="flex gap-3 rounded-xl border border-line bg-card p-2.5">
      {r.image_url && (
        <img src={assetUrl(r.image_url)} alt="" className="h-16 w-16 shrink-0 rounded-lg bg-paper object-cover" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-tight">{r.name}</p>
        <p className="text-xs text-muted">
          {rupiah(r.total_price)} · {durationLabel(r.qty_24h, r.qty_6h)}
          {!r.in_budget && ' · di atas budget'}
        </p>
        {r.reason && <p className="mt-1 text-xs text-ink-soft">{r.reason}</p>}
        <div className="mt-2 flex gap-2">
          <Link to={bookingLinkFromCard(r)} onClick={onNavigate} className="btn-primary btn-sm">
            Sewa kamera ini
          </Link>
          <Link to={`/kamera/${r.camera_model_id}`} onClick={onNavigate} className="btn-ghost btn-sm">
            Detail
          </Link>
        </div>
      </div>
    </article>
  )
}

function SchedulePicker({ onPick, disabled }) {
  const { settings } = useMeta()
  const times = useMemo(() => timeOptions(settings), [settings])
  const [date, setDate] = useState(nowWib().add(1, 'day').format('YYYY-MM-DD'))
  const [time, setTime] = useState('10:00')
  return (
    <div className="rounded-xl border border-line bg-card p-3">
      <p className="text-xs font-semibold">Kapan mau ambil kameranya?</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <input
          type="date"
          className="input"
          min={nowWib().format('YYYY-MM-DD')}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Tanggal ambil"
        />
        <select className="input" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Jam ambil">
          {times.map((t) => (
            <option key={t} value={t}>
              {t.replace(':', '.')}
            </option>
          ))}
        </select>
      </div>
      <button
        className="btn-dark btn-sm mt-2 w-full"
        disabled={disabled}
        onClick={() => onPick(combineIso(date, time))}
      >
        Cek kamera yang kosong
      </button>
    </div>
  )
}

function AdminContact() {
  if (!WA_NUMBER && !IG_URL) {
    return <p className="text-xs text-muted">Hubungi admin lewat WhatsApp atau DM Instagram @oldvibescam.</p>
  }
  return (
    <div className="flex flex-wrap gap-2">
      {WA_NUMBER && (
        <a className="btn-dark btn-sm" href={`https://wa.me/${WA_NUMBER}`} target="_blank" rel="noreferrer">
          Chat admin di WhatsApp
        </a>
      )}
      {IG_URL && (
        <a className="btn-outline btn-sm" href={IG_URL} target="_blank" rel="noreferrer">
          DM Instagram
        </a>
      )}
    </div>
  )
}

export default function AssistantChat() {
  const status = useAssistantStatus()
  const compare = useCompare()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState(loadState)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const listRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(state))
    } catch {
      /* storage penuh / tidak tersedia */
    }
  }, [state])

  useEffect(() => {
    if (open) listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [open, state.messages.length, busy])

  if (!status?.enabled) return null

  async function send(text, { startAt } = {}) {
    const pesan = text.trim()
    if (!pesan || busy) return
    const sched = startAt ?? state.startAt
    // Riwayat = 10 giliran terakhir (tanpa sapaan awal buatan frontend)
    const riwayat = state.messages
      .filter((m) => m !== GREETING && !m.error && m.text)
      .slice(-10)
      .map((m) => ({ peran: m.role, teks: m.text.slice(0, 1000) }))
    setState((s) => ({ ...s, startAt: sched, messages: [...s.messages, { role: 'customer', text: pesan }] }))
    setInput('')
    setError(null)
    setBusy(true)
    try {
      const out = await sendChat({ pesan, riwayat, konteks: state.konteks, startAt: sched })
      setState((s) => ({
        ...s,
        konteks: out.context,
        messages: [
          ...s.messages,
          { role: 'asisten', text: out.reply, quick: out.quick_replies, recs: out.recommendations, action: out.action },
        ],
      }))
    } catch (err) {
      // Jadwal tidak valid (mis. jam di luar operasional) -> jangan simpan jadwalnya
      if (startAt) setState((s) => ({ ...s, startAt: null }))
      setError({ message: errorMessage(err, 'Asisten belum bisa menjawab. Coba lagi ya.'), retry: pesan })
    } finally {
      setBusy(false)
    }
  }

  function reset() {
    setState({ messages: [GREETING], konteks: null, startAt: null })
    setError(null)
    inputRef.current?.focus()
  }

  const last = state.messages.at(-1)
  // Tombol "Pilih tanggal" / "Hubungi admin" sudah diganti pemilih jadwal / tombol kontak di gelembung
  const quick =
    last?.role === 'asisten'
      ? (last.quick ?? []).filter(
          (q) => !(last.action === 'pilih_tanggal' && /tanggal/i.test(q)) && !/^hubungi admin$/i.test(q),
        )
      : []
  const lifted = compare.items.length > 0

  return (
    <>
      {!open && (
        <button
          className={`fixed right-4 z-40 flex items-center gap-2 rounded-full bg-forest-800 px-5 py-3 text-label font-semibold uppercase text-cream shadow-photo transition hover:bg-forest-700 ${
            lifted ? 'bottom-20' : 'bottom-4'
          }`}
          onClick={() => {
            setOpen(true)
            setTimeout(() => inputRef.current?.focus(), 50)
          }}
          aria-label="Buka asisten chat"
        >
          <span aria-hidden="true">💬</span> Tanya asisten
        </button>
      )}

      {open && (
        <section
          className="fixed inset-x-0 bottom-0 z-50 flex h-[85dvh] flex-col border border-line bg-paper shadow-2xl sm:inset-x-auto sm:bottom-4 sm:right-4 sm:h-[min(640px,85dvh)] sm:w-96 sm:rounded-xl"
          aria-label="Asisten chat Oldvibescam"
        >
          <header className="flex items-center justify-between gap-2 border-b border-line bg-card px-4 py-3 sm:rounded-t-xl">
            <div className="min-w-0">
              <p className="font-display text-display-sm">Asisten <em>Oldvibescam</em></p>
              <p className="truncate text-xs text-muted">
                {state.startAt
                  ? `Jadwal: ${fmtDate(state.startAt)} ${fmtTime(state.startAt)} WIB`
                  : 'Rekomendasi kamera & info sewa'}
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button className="btn-ghost btn-sm" onClick={reset} disabled={busy}>
                Mulai baru
              </button>
              <button className="btn-ghost btn-sm" onClick={() => setOpen(false)} aria-label="Tutup asisten">
                ✕
              </button>
            </div>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-3 py-4" aria-live="polite">
            {state.messages.map((m, i) => (
              <div key={i} className={`flex flex-col gap-2 ${m.role === 'customer' ? 'items-end' : 'items-start'}`}>
                <p
                  className={`max-w-[85%] whitespace-pre-line rounded-xl px-3.5 py-2 text-sm ${
                    m.role === 'customer'
                      ? 'rounded-br-sm bg-forest-800 text-cream'
                      : 'rounded-bl-sm bg-card text-ink shadow-sm'
                  }`}
                >
                  {m.text}
                </p>
                {m.recs?.length > 0 && (
                  <div className="w-full space-y-2">
                    {m.recs.map((r) => (
                      <RecCard key={r.camera_id} r={r} onNavigate={() => setOpen(false)} />
                    ))}
                  </div>
                )}
                {m === last && m.action === 'pilih_tanggal' && (
                  <div className="w-full">
                    <SchedulePicker
                      disabled={busy}
                      onPick={(iso) => send(`Cek jadwal ${fmtDate(iso)} jam ${fmtTime(iso)}`, { startAt: iso })}
                    />
                  </div>
                )}
                {m === last && m.action === 'teruskan_ke_admin' && <AdminContact />}
              </div>
            ))}
            {busy && (
              <div className="flex items-center gap-2 text-xs text-muted" role="status">
                <Spinner className="h-4 w-4" /> Asisten sedang mengetik...
              </div>
            )}
            {error && (
              <div className="rounded-xl border border-bad/30 bg-bad-soft px-3 py-2 text-sm text-bad" role="alert">
                {error.message}
                <button className="ml-2 underline" onClick={() => send(error.retry)}>
                  Coba lagi
                </button>
              </div>
            )}
          </div>

          {quick.length > 0 && !busy && (
            <div className="flex gap-2 overflow-x-auto border-t border-line px-3 py-2">
              {quick.map((q) => (
                <button
                  key={q}
                  className="shrink-0 rounded-full border border-ink-soft/40 bg-card px-3 py-1 text-xs hover:border-ink"
                  onClick={() => send(q)}
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <form
            className="flex gap-2 border-t border-line bg-card px-3 py-3 sm:rounded-b-xl"
            onSubmit={(e) => {
              e.preventDefault()
              send(input)
            }}
          >
            <input
              ref={inputRef}
              className="input flex-1"
              value={input}
              maxLength={500}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tulis pesan... (jangan kirim data pribadi)"
              aria-label="Pesan untuk asisten"
            />
            <button className="btn-primary" disabled={busy || !input.trim()}>
              Kirim
            </button>
          </form>
        </section>
      )}
    </>
  )
}
