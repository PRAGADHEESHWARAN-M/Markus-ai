import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { ErrorNote, Field } from '../components/ui.jsx'
import Orb from '../components/Orb.jsx'

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-full items-center justify-center p-5">
      <div className="w-full max-w-md">
        <div className="mb-4 flex justify-center"><Orb size={70} showWave={false} /></div>
        <div className="glass rounded-3xl p-7">
          <h1 className="font-display text-2xl font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-ink-dim">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-4 text-center text-sm text-ink-dim">{footer}</p>
      </div>
    </div>
  )
}

function useSubmit(action) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const from = useLocation().state?.from || '/app'
  const submit = async (e) => {
    e.preventDefault()
    setError(''); setBusy(true)
    try { await action(new FormData(e.currentTarget)); navigate(from, { replace: true }) }
    catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return { error, busy, submit }
}

export function Login() {
  const { user, login } = useAuth()
  const { error, busy, submit } = useSubmit((f) => login(f.get('email'), f.get('password')))
  if (user) return <Navigate to="/app" replace />
  return (
    <AuthShell title="Welcome back" subtitle="Log in to continue with Markus." footer={<>New here? <Link className="text-violet-neon underline" to="/register">Create an account</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email"><input className="input" name="email" type="email" required autoComplete="email" autoFocus /></Field>
        <Field label="Password"><input className="input" name="password" type="password" required autoComplete="current-password" /></Field>
        <ErrorNote>{error}</ErrorNote>
        <button className="btn-violet w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
    </AuthShell>
  )
}

export function Register() {
  const { user, register } = useAuth()
  const { error, busy, submit } = useSubmit((f) => register(f.get('name'), f.get('email'), f.get('password')))
  if (user) return <Navigate to="/app" replace />
  return (
    <AuthShell title="Create your account" subtitle="Your assistant, your data." footer={<>Already registered? <Link className="text-violet-neon underline" to="/login">Log in</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name"><input className="input" name="name" required maxLength={80} autoComplete="name" autoFocus /></Field>
        <Field label="Email"><input className="input" name="email" type="email" required autoComplete="email" /></Field>
        <Field label="Password" hint="At least 8 characters."><input className="input" name="password" type="password" required minLength={8} autoComplete="new-password" /></Field>
        <ErrorNote>{error}</ErrorNote>
        <button className="btn-violet w-full" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      </form>
    </AuthShell>
  )
}
