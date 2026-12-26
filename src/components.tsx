import { useEffect, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { LOGO_LETTERS, LOGO_WORD, TUITION_NAME } from './config'
import { api } from './lib/api'
import { useStore } from './lib/store'
import type { Kind, Result } from './lib/types'

/** The name as alphabet blocks. */
export function Logo() {
  return (
    <span className="logo" role="img" aria-label={TUITION_NAME}>
      {[...LOGO_LETTERS].map((l, i) => <span key={i} className="block" aria-hidden="true">{l}</span>)}
      <span aria-hidden="true">{LOGO_WORD}</span>
    </span>
  )
}

export function SignOut({ className = 'link' }: { className?: string }) {
  const { refresh } = useStore()
  const navigate = useNavigate()
  return <button className={className} onClick={async () => { await api.signOut(); await refresh(); navigate('/') }}>Sign out</button>
}

const ICONS: Record<Kind, string> = {
  lesson: 'M12 7v12M12 7C10 5 7 4.5 3.5 4.5V17C7 17 10 17.5 12 19c2-1.5 5-2 8.5-2V4.5C17 4.5 14 5 12 7z',
  quiz: 'M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.3M12 18.5v.1',
  homework: 'M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM13.5 7l3.5 3.5',
}

/** A picture for each kind of work, for children who can't read it yet. */
export function KindIcon({ kind }: { kind: Kind }) {
  return (
    <span className="kind-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[kind]} /></svg>
    </span>
  )
}

/** Coloured steps showing how far through a lesson or quiz the child is. */
export function Steps({ at, total }: { at: number; total: number }) {
  return (
    <span className="steps" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => <span key={i} className={i <= at ? 'on' : ''} />)}
    </span>
  )
}

export function Confetti() {
  return (
    <span className="confetti" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => {
        const angle = (i / 28) * Math.PI * 2
        const far = 130 + ((i * 47) % 110)
        return <i key={i} style={{ '--x': `${Math.cos(angle) * far}px`, '--y': `${Math.sin(angle) * far}px`, '--turn': `${i * 73}deg` } as CSSProperties} />
      })}
    </span>
  )
}

/** The teacher's rubber stamp. No stars means the work is handed in and waiting. */
export function Stamp({ stars, big }: { stars: number; big?: boolean }) {
  const label = stars ? `${stars} ${stars === 1 ? 'star' : 'stars'}` : 'Handed in'
  return (
    <span className={big ? 'stamp big' : 'stamp'} role="img" aria-label={label}>
      {stars ? '★'.repeat(stars) : 'Handed in'}
    </span>
  )
}

export function ReadAloud({ text }: { text: string }) {
  const [speaking, setSpeaking] = useState(false)
  useEffect(() => {
    setSpeaking(false)
    return () => window.speechSynthesis?.cancel()
  }, [text])
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    const update = () => setVoices(speechSynthesis.getVoices())
    update()
    speechSynthesis.addEventListener('voiceschanged', update)
    return () => speechSynthesis.removeEventListener('voiceschanged', update)
  }, [])
  const lang = /[\u0b80-\u0bff]/.test(text) ? 'ta-IN' : /[\u0600-\u06ff]/.test(text) ? 'ar-SA' : 'en-GB'
  const english = lang === 'en-GB'
  const voice = voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2)))
  // Without a Tamil or Arabic voice on the device, the button would stay silent.
  if (!('speechSynthesis' in window) || (!english && !voice)) return null

  function toggle() {
    speechSynthesis.cancel()
    if (speaking) return setSpeaking(false)
    const speech = new SpeechSynthesisUtterance(text.replace(/_{2,}/g, ' blank '))
    speech.lang = lang
    if (!english && voice) speech.voice = voice
    speech.rate = 0.85
    speech.onend = speech.onerror = () => setSpeaking(false)
    speechSynthesis.speak(speech)
    setSpeaking(true)
  }
  return (
    <button type="button" className="button light read" onClick={toggle}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM16 9a4.5 4.5 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />
      </svg>
      {speaking ? 'Stop reading' : 'Read to me'}
    </button>
  )
}

export function Photo({ result }: { result: Result }) {
  const [url, setUrl] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    let current = true
    setUrl(undefined)
    api.photoUrl(result).then((u) => current && setUrl(u), () => current && setUrl(null))
    return () => { current = false }
  }, [result])
  if (url === undefined) return <p className="photo-empty">Loading the photo…</p>
  if (!url) return <p className="photo-empty">The photo can’t be shown. It may have been deleted.</p>
  return <a href={url} target="_blank" rel="noreferrer"><img className="photo" src={url} alt="Homework handed in" /></a>
}
