import { useEffect, useState } from 'react'
import { api } from './lib/api'
import type { Result } from './lib/types'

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
  if (!('speechSynthesis' in window)) return null

  function toggle() {
    speechSynthesis.cancel()
    if (speaking) return setSpeaking(false)
    const speech = new SpeechSynthesisUtterance(text)
    speech.lang = 'en-GB'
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
