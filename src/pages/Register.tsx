import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Logo } from '../components'
import { PHONE_HOME, TUITION_NAME } from '../config'
import { api, isDemo } from '../lib/api'
import { BAD_NUMBER, readPhone } from '../lib/phone'
import { useStore } from '../lib/store'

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
    setBusy(true)
    setProblem('')
    try {
      const signedIn = await api.register(text('email'), String(f.get('password')), {
        wants, name: text('name'), whatsapp,
        child_name: text('child') || null, grade: Number(text('grade')) || null, pin: text('pin') || null,
      })
      if (!signedIn) return setCheckEmail(true)
      await refresh()
      navigate('/')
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
          <Link className="button" to="/">Go to sign in</Link>
        </div>
      </main>
    )
  return (
    <main className="page narrow register sunny">
      <h1><Logo /></h1>
      <p className="lead">Make an account. You can use it after the teacher approves it.</p>
      <form className="sheet form" onSubmit={submit}>
        <fieldset>
          <legend>I am a</legend>
          <label className="radio"><input type="radio" name="wants" checked={wants === 'family'} onChange={() => setWants('family')} /> Parent or guardian</label>
          <label className="radio"><input type="radio" name="wants" checked={wants === 'teacher'} onChange={() => setWants('teacher')} /> Teacher</label>
        </fieldset>
        <label>Your name<input name="name" required pattern=".*\S.*" maxLength={60} autoComplete="name" /></label>
        {wants === 'family' && (
          <>
            <label>Child’s first name<input name="child" required pattern=".*\S.*" maxLength={40} autoComplete="off" /></label>
            <label>Child’s grade<input name="grade" type="number" min={1} max={12} required /></label>
            <label>Secret number for your child (4 digits)<input name="pin" required pattern="[0-9]{4}" title="Four digits" inputMode="numeric" autoComplete="off" /></label>
            <p className="quiet">Your child types this number to open their books. If you have more children here, tell the teacher.</p>
          </>
        )}
        <label>WhatsApp number<input name="whatsapp" type="tel" required autoComplete="tel" /></label>
        <label>Email<input name="email" type="email" required autoComplete="username" /></label>
        <label>Password (8 letters or more)<input name="password" type="password" required minLength={8} autoComplete="new-password" /></label>
        {wants === 'family' && (
          <label className="radio"><input type="checkbox" required /> I am this child’s parent or guardian. {TUITION_NAME} may keep these details and my child’s schoolwork to run the classes.</label>
        )}
        {problem && <p className="problem" role="alert">{problem}</p>}
        <button className="button" disabled={busy}>{busy ? 'Sending…' : 'Register'}</button>
      </form>
      <p>Have an account? <Link to="/">Sign in</Link></p>
    </main>
  )
}
