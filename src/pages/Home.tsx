import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Logo, SignOut } from '../components'
import { api, isDemo } from '../lib/api'
import { demoSignIn } from '../lib/demoApi'
import { useStore } from '../lib/store'
import type { Role } from '../lib/types'
import { useCheck } from '../lib/useCheck'
import { askToApprove } from '../lib/whatsapp'
import { Welcome } from './Welcome'

/** The home page and the sign in page. People who are signed in go straight to their own pages from both. */
export function Home({ signIn }: { signIn?: boolean }) {
  const { role, refresh } = useStore()
  const navigate = useNavigate()

  async function open(path: string, as: Role) {
    if (isDemo) {
      demoSignIn(as)
      await refresh()
    }
    navigate(path)
  }

  if (role === 'waiting' || role === 'stopped') return <NotOpen />
  if (role && !isDemo) return <Navigate to={role === 'family' ? '/student' : '/teacher'} replace />
  if (!signIn) return <Welcome />
  if (!isDemo) return <SignIn />

  return (
    <main className="page home sunny">
      <Doodles />
      <h1><Logo /></h1>
      <p className="lead">Which screen do you want to try?</p>
      <div className="doors">
        <button className="book maths door" onClick={() => open('/student', 'family')}>
          <span className="plate"><strong>Family</strong><span>Do work and join class</span></span>
        </button>
        <button className="book maths owner door" onClick={() => open('/teacher', 'owner')}>
          <span className="plate"><strong>Owner</strong><span>See every class and teacher</span></span>
        </button>
        <button className="book english door" onClick={() => open('/teacher', 'teacher')}>
          <span className="plate"><strong>Teacher</strong><span>Set work for my own classes</span></span>
        </button>
      </div>
      <Link to="/register">Register</Link>
    </main>
  )
}

/** For someone who has signed in but is not approved. A new account opens by itself once it is approved. */
function NotOpen() {
  const { role, data, refresh } = useStore()
  const navigate = useNavigate()
  const waiting = role === 'waiting'
  const mine = data.accounts[0]
  const message = waiting && mine ? askToApprove(mine) : null
  useCheck(waiting, async () => {
    const now = await api.role()
    if (now === 'waiting') return
    await refresh()
    if (now === 'family') navigate('/student')
    if (now === 'teacher') navigate('/teacher')
  })

  return (
    <main className="page narrow sunny">
      <Doodles />
      <h1><Logo /></h1>
      <div className="sheet form" role="status">
        <h2>{waiting ? 'One more step' : 'This account is closed'}</h2>
        {!waiting ? <p>Ask your teacher if you think this is a mistake.</p>
          : message ? <p>Send us the WhatsApp message, so we know it is you. The message is already typed. Just press Send.</p>
          : <p>Message your teacher and ask them to activate your account.</p>}
        {message && <a className="button" href={message} target="_blank" rel="noreferrer">Send WhatsApp message</a>}
        {waiting && <p>Already sent? Wait for your teacher to approve you. This page then opens by itself.</p>}
        <SignOut />
      </div>
    </main>
  )
}

/** A pencil, a ruler, a star and a paper plane around the edge of the page. */
function Doodles() {
  return (
    <div className="doodles" aria-hidden="true">
      <svg className="pencil" viewBox="0 0 60 260"><path d="M6 50h48v170H6z" fill="#2563eb" /><path d="M22 50h16v170H22z" fill="#5b8cf5" /><path d="M6 50 30 4l24 46z" fill="#ffe9c9" /><path d="M22 19 30 4l8 15z" fill="#22235f" /><path d="M6 220h48v14H6z" fill="#d6dbe6" /><path d="M6 234h48v10a12 12 0 0 1-12 12H18a12 12 0 0 1-12-12z" fill="#ff7fa5" /></svg>
      <svg className="ruler" viewBox="0 0 70 300"><rect width="70" height="300" rx="6" fill="#0d7f4d" /><path d="M70 25H42M70 50H54M70 75H42M70 100H54M70 125H42M70 150H54M70 175H42M70 200H54M70 225H42M70 250H54M70 275H42" stroke="#fff" strokeWidth="4" /></svg>
      <svg className="star" viewBox="0 0 100 100"><path d="m50 6 13 29 31 3-23 21 6 31-27-16-27 16 6-31L6 38l31-3z" fill="#e11d5c" stroke="#e11d5c" strokeWidth="8" strokeLinejoin="round" /></svg>
      <svg className="plane" viewBox="0 0 120 100"><path d="M4 46 116 4 84 92 56 64z" fill="#fff" /><path d="M116 4 56 64l-6 30-10-38z" fill="#d9ccff" /><path d="m56 64-6 30 16-20z" fill="#6a3fe0" /></svg>
    </div>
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
    <main className="page narrow sunny">
      <Doodles />
      <h1><Logo /></h1>
      <p className="lead">Parents and teachers sign in here.</p>
      <form className="sheet form" onSubmit={submit}>
        <label>Email<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {failed && <p className="problem" role="alert">That did not work. Check the email, password and your internet connection.</p>}
        <button className="button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="quiet">Forgot your password? Ask your teacher for a new one.</p>
      </form>
      <p>New here? <Link to="/register">Register</Link></p>
    </main>
  )
}
