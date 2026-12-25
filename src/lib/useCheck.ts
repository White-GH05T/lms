import { useEffect, useRef } from 'react'

const EVERY = 15_000

/**
 * Runs check every 15 seconds, but only while the page is on screen.
 * Runs onReturn once when the person comes back to the page, even when check is off.
 */
export function useCheck(on: boolean, check: () => Promise<unknown>, onReturn = check) {
  const latest = useRef({ check, onReturn })
  useEffect(() => { latest.current = { check, onReturn } })
  useEffect(() => {
    // A check that fails, for example without internet, is simply tried again next time.
    const run = (f: () => Promise<unknown>) => { f().catch(() => {}) }
    const back = () => { if (!document.hidden) run(latest.current.onReturn) }
    const timer = on ? setInterval(() => { if (!document.hidden) run(latest.current.check) }, EVERY) : undefined
    document.addEventListener('visibilitychange', back)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', back) }
  }, [on])
}
