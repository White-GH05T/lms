import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { TUITION_NAME } from '../config'
import { api, isDemo } from '../lib/api'
import { demoSignIn } from '../lib/demoApi'
import { useStore } from '../lib/store'
import type { Role } from '../lib/types'

export function Home() {
  const { role, refresh } = useStore()
  const navigate = useNavigate()

  async function open(path: string, as: Role) {
    if (isDemo) {
      demoSignIn(as)
      await refresh()
    }
    navigate(path)
  }

  if (!isDemo && !role) return <SignIn />
  if (!isDemo && role === 'teacher') return <Navigate to="/teacher" replace />

  return (
    <main className="page home">
      <h1>{TUITION_NAME}</h1>
      <p className="lead">Who is using this now?</p>
      <div className="doors">
        <button className="book maths" onClick={() => open('/student', 'family')}>
          <span className="plate"><strong>Student</strong><span>Open my books</span></span>
        </button>
        <button className="book science" onClick={() => open('/parent', 'family')}>
          <span className="plate"><strong>Parent</strong><span>See how my child is doing</span></span>
        </button>
        {isDemo && (
          <button className="book english" onClick={() => open('/teacher', 'teacher')}>
            <span className="plate"><strong>Teacher</strong><span>Set work and check homework</span></span>
          </button>
        )}
      </div>
      {!isDemo && <button className="link" onClick={async () => { await api.signOut(); await refresh() }}>Sign out</button>}
    </main>
  )
}

function SignIn() {
  const { refresh } = useStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setFailed(false)
    try {
      await api.signIn(email.trim(), password)
      await refresh()
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <main className="page narrow">
      <h1>{TUITION_NAME}</h1>
      <p className="lead">Parents and teachers sign in here.</p>
      <form className="sheet form" onSubmit={submit}>
        <label>Email<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {failed && <p className="problem" role="alert">That did not work. Check the email, password and your internet connection.</p>}
        <button className="button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="quiet">Forgot your password? Ask your teacher for a new one.</p>
      </form>
    </main>
  )
}
