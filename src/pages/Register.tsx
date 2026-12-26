import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Logo } from '../components'
import { PHONE_HOME, TUITION_NAME } from '../config'
import { api, isDemo } from '../lib/api'
import { BAD_NUMBER, readPhone } from '../lib/phone'
import { useStore } from '../lib/store'
import type { Registration } from '../lib/types'
import { askToApprove } from '../lib/whatsapp'

const PROBLEMS: Record<string, string> = {
  user_already_exists: 'This email is registered already. Go back and sign in.',
  email_exists: 'This email is registered already. Go back and sign in.',
  weak_password: 'That password is too easy to guess. Choose a longer one.',
  email_address_invalid: 'That email does not look right. Check the spelling.',
  signup_disabled: 'Registration is closed right now. Ask your teacher.',
  over_request_rate_limit: 'Too many people are registering right now. Wait a few minutes, then try again.',
  over_email_send_rate_limit: 'Too many people are registering right now. Wait a few minutes, then try again.',
}

export function Register() {
  const { role, refresh } = useStore()
  const navigate = useNavigate()
  const [wants, setWants] = useState<'family' | 'teacher'>('family')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [checkEmail, setCheckEmail] = useState(false)

  if (role && !isDemo) return <Navigate to="/" replace />

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const text = (name: string) => String(f.get(name) ?? '').trim()
    const whatsapp = text('whatsapp') ? readPhone(text('whatsapp'), PHONE_HOME) : null
    if (text('whatsapp') && !whatsapp) return setProblem(BAD_NUMBER(PHONE_HOME))
    const details: Registration = { wants, name: text('name'), child_name: text('child') || null, whatsapp }
    setBusy(true)
    setProblem('')
    try {
      const signedIn = await api.register(text('email'), String(f.get('password')), details)
      if (!signedIn) return setCheckEmail(true)
      await refresh()
      navigate('/')
      // Some phones block this. The next page has a button that does the same.
      const message = askToApprove(details)
      if (message) window.open(message, '_blank', 'noopener')
    } catch (error) {
      setProblem(PROBLEMS[(error as { code?: string }).code ?? ''] ?? 'That did not work. Check your internet connection and try again.')
      setBusy(false)
    }
  }

  if (checkEmail)
    return (
      <main className="page narrow sunny">
        <h1><Logo /></h1>
        <div className="sheet form" role="status">
          <h2>Check your email</h2>
          <p>We sent you a link. Open it, then come back and sign in.</p>
          <Link className="button" to="/sign-in">Go to sign in</Link>
        </div>
      </main>
    )
  return (
    <main className="page narrow register sunny">
      <h1><Logo /></h1>
      <p className="lead">{wants === 'family' ? 'Register your child' : 'Register as a teacher'}</p>
      <form className="sheet form" onSubmit={submit}>
        {wants === 'family'
          ? <label key="child">Child’s first name<input name="child" required pattern=".*\S.*" maxLength={40} autoComplete="off" /></label>
          : <label key="name">Your name<input name="name" required pattern=".*\S.*" maxLength={60} autoComplete="name" /></label>}
        <label>WhatsApp number<input name="whatsapp" type="tel" required autoComplete="tel" /></label>
        <label>Email<input name="email" type="email" required autoComplete="username" /></label>
        <label>Password (8 letters or more)<input name="password" type="password" required minLength={8} autoComplete="new-password" /></label>
        {wants === 'family' && (
          <label className="radio"><input type="checkbox" required /> I am this child’s parent or guardian. {TUITION_NAME} may keep these details and my child’s schoolwork to run the classes.</label>
        )}
        {problem && <p className="problem" role="alert">{problem}</p>}
        <button className="button" disabled={busy}>{busy ? 'Sending…' : 'Register'}</button>
      </form>
      <p>Have an account? <Link to="/sign-in">Sign in</Link></p>
      <p>
        <button className="link" onClick={() => { setProblem(''); setWants(wants === 'family' ? 'teacher' : 'family') }}>
          {wants === 'family' ? 'I am a teacher' : 'I am a parent'}
        </button>
      </p>
    </main>
  )
}
