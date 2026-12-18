import { useState } from 'react'
import { useStore } from './store'

/** Runs a change, reloads the data, and keeps track of what to tell the teacher. */
export function useSave() {
  const { refresh } = useStore()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function save(change: () => Promise<void>) {
    setBusy(true)
    setProblem('')
    try {
      await change()
      await refresh()
      return true
    } catch {
      setProblem('This did not save. Check your internet connection and try again.')
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, problem, setProblem, save }
}
