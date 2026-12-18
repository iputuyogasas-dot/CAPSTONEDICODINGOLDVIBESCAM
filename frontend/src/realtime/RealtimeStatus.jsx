import { useRealtime } from './RealtimeContext'

/** Indikator koneksi real-time + tombol suara notifikasi. */
export function RealtimeStatus({ compact = false }) {
  const { status, muted, setMuted } = useRealtime()
  const online = status === 'online'
  const label = online ? 'Real-time aktif' : status === 'connecting' ? 'Menghubungkan…' : 'Offline · cek tiap 5 dtk'

  return (
    <div className={`flex items-center gap-2 ${compact ? '' : 'px-3'}`}>
      <span className="flex items-center gap-1.5 text-xs text-muted" title={label}>
        <span className={`h-2 w-2 rounded-full ${online ? 'bg-ok' : status === 'connecting' ? 'bg-warn' : 'bg-bad'}`} />
        {!compact && label}
      </span>
      <button
        className="ml-auto rounded-md px-1.5 py-0.5 text-xs text-muted hover:bg-line/60"
        onClick={() => setMuted(!muted)}
        aria-label={muted ? 'Nyalakan suara notifikasi' : 'Matikan suara notifikasi'}
        title={muted ? 'Suara notifikasi mati' : 'Suara notifikasi nyala'}
      >
        {muted ? '🔇' : '🔔'}
      </button>
    </div>
  )
}
