import { useState } from 'react'
import { useApi } from '../../lib/useApi'
import { api, errorMessage } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { useToast } from '../../components/Toast'
import { Alert, Field, Modal, PageLoader, Spinner } from '../../components/ui'

/** T-095 kelola akun karyawan, T-096 tambah akun (owner). */
export default function AccountsPage() {
  const toast = useToast()
  const { user: me } = useAuth()
  const { data, error, loading, reload } = useApi('/admin/users')
  const [modal, setModal] = useState(null) // { kind: 'password' | 'new', user? }
  const [form, setForm] = useState({})
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')

  if (loading) return <PageLoader />
  if (error) return <Alert tone="error">{errorMessage(error)}</Alert>

  async function toggleActive(u) {
    const verb = u.is_active ? 'nonaktifkan' : 'aktifkan'
    if (!window.confirm(`Yakin ${verb} akun ${u.name}?`)) return
    try {
      await api.patch(`/admin/users/${u.id}`, { is_active: !u.is_active })
      toast.success(`Akun ${u.name} di${verb}`)
      reload({ silent: true })
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setFormError('')
    try {
      if (modal.kind === 'password') {
        await api.patch(`/admin/users/${modal.user.id}`, { password: form.password })
        toast.success(`Password ${modal.user.name} direset`)
      } else {
        await api.post('/admin/users', { name: form.name, email: form.email, password: form.password, role: 'staff' })
        toast.success('Akun karyawan dibuat')
      }
      setModal(null)
      reload({ silent: true })
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function open(kind, user) {
    setForm({ name: '', email: '', password: '' })
    setFormError('')
    setModal({ kind, user })
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl">Akun dashboard</h1>
        <button className="btn-primary" onClick={() => open('new')}>
          + Tambah karyawan
        </button>
      </div>
      <div className="card divide-y divide-line">
        {data.items.map((u) => (
          <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="font-medium">
                {u.name} {u.id === me.id && <span className="text-xs text-muted">(Anda)</span>}
              </p>
              <p className="text-xs text-muted">
                {u.email} · {u.role === 'owner' ? 'Owner' : 'Karyawan'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`chip ${u.is_active ? 'bg-ok-soft text-ok' : 'bg-line text-muted'}`}>
                {u.is_active ? 'Aktif' : 'Nonaktif'}
              </span>
              <button className="btn-outline btn-sm" onClick={() => open('password', u)}>
                Reset password
              </button>
              {u.id !== me.id && (
                <button className="btn-ghost btn-sm" onClick={() => toggleActive(u)}>
                  {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">Akun yang dinonaktifkan langsung keluar dan tidak bisa login lagi.</p>

      <Modal
        open={Boolean(modal)}
        onClose={() => !busy && setModal(null)}
        title={modal?.kind === 'password' ? `Reset password ${modal.user.name}` : 'Tambah akun karyawan'}
      >
        {modal && (
          <form onSubmit={submit} className="space-y-3">
            {modal.kind === 'new' && (
              <>
                <Field label="Nama">
                  <input className="input" required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </Field>
                <Field label="Email">
                  <input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </Field>
              </>
            )}
            <Field label={modal.kind === 'new' ? 'Password' : 'Password baru'} hint="Minimal 8 karakter">
              <input
                className="input"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </Field>
            {formError && <Alert tone="error">{formError}</Alert>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setModal(null)}>
                Batal
              </button>
              <button className="btn-primary" disabled={busy}>
                {busy && <Spinner className="h-4 w-4" />} Simpan
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
