import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, assetUrl, errorMessage } from '../../lib/api'
import { useMeta, timeOptions } from '../../lib/meta'
import { rupiah, durationLabel, TYPE_LABEL } from '../../lib/format'
import { combineIso, fmtDate, fmtTime, nowWib } from '../../lib/time'
import { Alert, Spinner, Stepper } from '../../components/ui'
import { parseNeed, useAssistantStatus } from '../../lib/assistant'

const BUDGETS = [40000, 50000, 60000, 90000, 150000]
const DURATIONS = [
  { key: '6', label: '6 jam', qty24: 0, qty6: 1 },
  { key: '24', label: '24 jam', qty24: 1, qty6: 0 },
  { key: 'custom', label: 'Kombinasi' },
]
const TYPES = [
  ['any', 'Semua tipe'],
  ['mirrorless', 'Mirrorless'],
  ['digicam', 'Digicam'],
  ['instant', 'Instan'],
]

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1.5 text-sm transition ${
        active ? 'border-forest-800 bg-forest-800 text-cream' : 'border-line bg-card text-ink-soft hover:border-ink-soft'
      }`}
    >
      {children}
    </button>
  )
}

const FIELD_LABEL = { acara: 'acara', gaya: 'gaya foto', pengalaman: 'pengalaman', durasi: 'durasi', budget: 'anggaran' }

/** T-141 — kalimat bebas -> isian form (layanan AI tim AE, /api/assistant/parse-need). */
function NeedText({ onApply }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState(null)

  async function run(e) {
    e.preventDefault()
    if (text.trim().length < 3) return
    setBusy(true)
    setNote(null)
    try {
      const out = await parseNeed(text.trim())
      if (out.di_luar_konteks) {
        setNote({ tone: 'warn', text: out.pesan ?? 'Ceritakan kebutuhan sewa kameranya ya.' })
        return
      }
      const filled = onApply(out.form)
      const missing = out.field_kosong.filter((f) => f !== 'pengalaman').map((f) => FIELD_LABEL[f] ?? f)
      setNote({
        tone: filled ? 'ok' : 'info',
        text: filled
          ? `Form sudah diisi otomatis${missing.length ? `. Lengkapi: ${missing.join(', ')}` : '. Cek lagi lalu cari rekomendasi.'}`
          : 'Belum ada yang bisa diisi dari kalimat itu. Coba sebutkan acara, durasi, dan anggaran.',
      })
    } catch (err) {
      setNote({ tone: 'error', text: errorMessage(err, 'Belum bisa membaca kalimatnya. Isi form di bawah saja ya.') })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card mt-6 space-y-3 p-4" onSubmit={run}>
      <div>
        <h2 className="font-semibold">Ceritakan kebutuhanmu</h2>
        <p className="text-xs text-muted">Tulis satu kalimat, form di bawah terisi otomatis. Jangan tulis data pribadi.</p>
      </div>
      <textarea
        className="input min-h-20"
        maxLength={500}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="mis. buat wisuda kakak, aku pemula, budget 100rb sehari, mau hasil kayak foto jadul"
        aria-label="Ceritakan kebutuhan kamera"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-dark btn-sm" disabled={busy || text.trim().length < 3}>
          {busy && <Spinner className="h-4 w-4" />} Isi form otomatis
        </button>
        {note && <Alert tone={note.tone} className="flex-1 py-2">{note.text}</Alert>}
      </div>
    </form>
  )
}

/** T-110 form rekomendasi, T-111 hasil top 3 + CTA pesan (F4.1–F4.3). */
export default function RecommendationPage() {
  const { purpose_tags: tags, settings } = useMeta()
  const times = useMemo(() => timeOptions(settings), [settings])
  const resultRef = useRef(null)
  const ai = useAssistantStatus()

  const [purpose, setPurpose] = useState('')
  const [budget, setBudget] = useState(50000)
  const [durKey, setDurKey] = useState('24')
  const [custom, setCustom] = useState({ qty24: 1, qty6: 1 })
  const [useSchedule, setUseSchedule] = useState(false)
  const [date, setDate] = useState(nowWib().add(1, 'day').format('YYYY-MM-DD'))
  const [time, setTime] = useState('10:00')
  const [prefs, setPrefs] = useState({ type: 'any', needs_video: false, beginner_friendly: false })
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const dur = durKey === 'custom' ? custom : DURATIONS.find((d) => d.key === durKey)

  async function submit(override = {}) {
    const p = override.purpose ?? purpose
    if (!p) {
      setError('Pilih dulu kebutuhan / acaranya.')
      return
    }
    const d = override.duration ?? { qty_24h: dur.qty24, qty_6h: dur.qty6 }
    const body = {
      purpose: p,
      budget: override.budget ?? budget,
      duration: d,
      start_at: useSchedule ? combineIso(override.date ?? date, override.time ?? time) : null,
      preferences: override.preferences ?? prefs,
    }
    setBusy(true)
    setError('')
    try {
      const res = await api.post('/recommendations', body)
      setResult({ ...res.data, request: body })
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    } catch (err) {
      setResult(null)
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function applySuggestion(s) {
    if (s.type === 'budget') {
      setBudget(s.budget)
      submit({ budget: s.budget })
    } else if (s.type === 'package') {
      const d = s.duration
      setDurKey(d.qty_6h === 0 && d.qty_24h === 1 ? '24' : 'custom')
      setCustom({ qty24: d.qty_24h, qty6: d.qty_6h })
      submit({ duration: d })
    } else if (s.type === 'type') {
      const p = { ...prefs, type: 'any' }
      setPrefs(p)
      submit({ preferences: p })
    } else if (s.type === 'video') {
      const p = { ...prefs, needs_video: false }
      setPrefs(p)
      submit({ preferences: p })
    }
  }

  /** Terapkan hasil parse-need ke form. Mengembalikan true bila ada field yang terisi. */
  function applyParsed(form) {
    let filled = false
    if (form.purpose && tags.some((t) => t.slug === form.purpose)) {
      setPurpose(form.purpose)
      filled = true
    }
    if (form.budget) {
      setBudget(form.budget)
      filled = true
    }
    if (form.duration) {
      const d = form.duration
      if (d.qty_24h === 0 && d.qty_6h === 1) setDurKey('6')
      else if (d.qty_24h === 1 && d.qty_6h === 0) setDurKey('24')
      else {
        setDurKey('custom')
        setCustom({ qty24: d.qty_24h, qty6: d.qty_6h })
      }
      filled = true
    }
    if (form.type || form.beginner_friendly !== null) {
      setPrefs((p) => ({
        ...p,
        ...(form.type ? { type: form.type } : {}),
        ...(form.beginner_friendly !== null ? { beginner_friendly: form.beginner_friendly } : {}),
      }))
      filled = true
    }
    return filled
  }

  function bookingLink(r) {
    const req = result.request
    const q = new URLSearchParams({ qty_24h: req.duration.qty_24h, qty_6h: req.duration.qty_6h })
    if (req.start_at) {
      q.set('date', req.start_at.slice(0, 10))
      q.set('time', req.start_at.slice(11, 16))
    }
    return `/kamera/${r.camera_model_id}?${q.toString()}#sewa`
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-display-lg">Bantu pilihkan kamera</h1>
      <p className="mt-1 text-sm text-muted">Jawab beberapa pertanyaan, kami carikan 3 kamera yang paling pas dan masih kosong.</p>

      {ai?.enabled && <NeedText onApply={applyParsed} />}

      <form
        className="mt-6 space-y-5"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <section className="card p-4">
          <h2 className="font-semibold">Untuk acara apa?</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {tags.map((t) => (
              <Chip key={t.slug} active={purpose === t.slug} onClick={() => setPurpose(t.slug)}>
                {t.name}
              </Chip>
            ))}
          </div>
        </section>

        <section className="card p-4">
          <h2 className="font-semibold">Berapa anggaranmu?</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {BUDGETS.map((b) => (
              <Chip key={b} active={budget === b} onClick={() => setBudget(b)}>
                {rupiah(b)}
              </Chip>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="text-sm text-muted">atau</span>
            <input
              type="number"
              className="input max-w-40"
              min={1000}
              step={1000}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              aria-label="Anggaran (Rp)"
            />
          </div>
        </section>

        <section className="card p-4">
          <h2 className="font-semibold">Berapa lama?</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {DURATIONS.map((d) => (
              <Chip key={d.key} active={durKey === d.key} onClick={() => setDurKey(d.key)}>
                {d.label}
              </Chip>
            ))}
          </div>
          {durKey === 'custom' && (
            <div className="mt-3 flex flex-wrap gap-4">
              <div>
                <span className="label">Paket 24 jam</span>
                <Stepper label="paket 24 jam" value={custom.qty24} max={7} onChange={(v) => setCustom({ ...custom, qty24: v })} />
              </div>
              <div>
                <span className="label">Paket 6 jam</span>
                <Stepper label="paket 6 jam" value={custom.qty6} max={4} onChange={(v) => setCustom({ ...custom, qty6: v })} />
              </div>
              <p className="self-end pb-2 text-sm text-ink-soft">= {durationLabel(custom.qty24, custom.qty6)}</p>
            </div>
          )}
          {dur.qty6 > 0 && <p className="mt-2 text-xs text-muted">Paket 6 jam hanya untuk Canon EOS M10 & Fujifilm X-A3.</p>}
        </section>

        <section className="card p-4">
          <label className="flex items-center justify-between gap-3">
            <span className="font-semibold">Sudah tahu tanggal & jam ambil?</span>
            <input type="checkbox" className="h-5 w-5" checked={useSchedule} onChange={(e) => setUseSchedule(e.target.checked)} />
          </label>
          {useSchedule && (
            <div className="mt-3 grid grid-cols-2 gap-2">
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
              <p className="col-span-2 text-xs text-muted">Hanya kamera yang masih kosong di jadwal ini yang direkomendasikan.</p>
            </div>
          )}
        </section>

        <section className="card space-y-3 p-4">
          <h2 className="font-semibold">Preferensi (opsional)</h2>
          <div className="flex flex-wrap gap-2">
            {TYPES.map(([v, l]) => (
              <Chip key={v} active={prefs.type === v} onClick={() => setPrefs({ ...prefs, type: v })}>
                {l}
              </Chip>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={prefs.needs_video} onChange={(e) => setPrefs({ ...prefs, needs_video: e.target.checked })} />
            Butuh rekam video
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={prefs.beginner_friendly}
              onChange={(e) => setPrefs({ ...prefs, beginner_friendly: e.target.checked })}
            />
            Yang mudah dipakai (pemula)
          </label>
        </section>

        {error && <Alert tone="error">{error}</Alert>}
        <button className="btn-primary w-full sm:w-auto" disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />} Cari rekomendasi
        </button>
      </form>

      <div ref={resultRef} className="scroll-mt-20">
        {result && (
          <section className="mt-8 space-y-4">
            <h2 className="font-display text-2xl">
              {result.results.length ? 'Rekomendasi untukmu' : 'Belum ada yang pas'}
            </h2>
            <p className="text-sm text-ink-soft">
              {result.purpose.name} · {durationLabel(result.duration.qty_24h, result.duration.qty_6h)} · anggaran{' '}
              {rupiah(result.request.budget)}
              {result.start_at && ` · ${fmtDate(result.start_at)} ${fmtTime(result.start_at)}`}
            </p>
            {result.engine === 'ai' && (
              <p className="text-xs text-muted">
                Diurutkan model AI Oldvibescam{result.ai?.model_version ? ` (${result.ai.model_version})` : ''} dari kamera
                yang sesuai anggaran & jadwal.
              </p>
            )}

            {result.results.map((r, i) => (
              <article key={r.camera_model_id} className="card overflow-hidden sm:flex">
                <div className="relative aspect-[4/3] bg-paper sm:w-56 sm:shrink-0">
                  {r.image_url && <img src={assetUrl(r.image_url)} alt={r.name} className="h-full w-full object-cover" />}
                  <span className="absolute left-3 top-3 rounded-full bg-ink px-2.5 py-0.5 text-xs font-semibold text-paper">
                    #{i + 1}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold">{r.name}</h3>
                      <p className="text-xs text-muted">{TYPE_LABEL[r.type]}</p>
                    </div>
                    <span className="chip bg-ok-soft text-ok">{Math.round(r.score * 100)}% cocok</span>
                  </div>
                  <ul className="space-y-1 text-sm text-ink-soft">
                    {r.reasons.map((reason) => (
                      <li key={reason} className="flex gap-2">
                        <span className="text-ok" aria-hidden="true">
                          ✓
                        </span>
                        {reason}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
                    <p className="font-display text-xl">{rupiah(r.total_price)}</p>
                    <div className="flex gap-2">
                      <Link to={`/kamera/${r.camera_model_id}`} className="btn-outline btn-sm">
                        Lihat detail
                      </Link>
                      <Link to={bookingLink(r)} className="btn-primary btn-sm">
                        Sewa sekarang
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            ))}

            {result.suggestions.length > 0 && (
              <div className="card space-y-3 p-4">
                <p className="text-sm">Coba salah satu saran ini:</p>
                {result.suggestions.map((s, i) => (
                  <div key={i} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>{s.message}</span>
                    {['budget', 'package', 'type', 'video'].includes(s.type) && (
                      <button className="btn-outline btn-sm" onClick={() => applySuggestion(s)}>
                        Terapkan
                      </button>
                    )}
                    {s.type === 'schedule' && s.slots && (
                      <div className="flex flex-wrap gap-2">
                        {s.slots.map((slot) => (
                          <Link
                            key={slot.start_at}
                            className="btn-outline btn-sm"
                            to={`/kamera/${s.camera_model_id}?date=${slot.date}&time=${slot.time}&qty_24h=${result.request.duration.qty_24h}&qty_6h=${result.request.duration.qty_6h}#sewa`}
                          >
                            {fmtDate(slot.start_at)} {fmtTime(slot.start_at)}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  )
}
