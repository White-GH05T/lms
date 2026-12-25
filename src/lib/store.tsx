import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from './api'
import { forTeacher } from './classes'
import type { Data, Role } from './types'

interface Store {
  role: Role | null
  data: Data
  /** Everything this person can see, even inside OnlyTeacher. */
  whole: Data
  refresh: () => Promise<void>
}
const EMPTY: Data = {
  me: null, teachers: [], classes: [], meetLinks: [], students: [], tasks: [], results: [], contacts: [], accounts: [], money: { rates: [], fees: [], payments: [] },
}
const Context = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ role: Role | null; data: Data } | null>(null)
  const [failed, setFailed] = useState(false)

  const refresh = useCallback(async () => {
    const role = await api.role()
    const own = role === 'waiting' ? await api.myAccount() : null
    const data = role && role !== 'waiting' && role !== 'stopped' ? await api.load() : { ...EMPTY, accounts: own ? [own] : [] }
    setState({ role, data })
    setFailed(false)
  }, [])

  const firstLoad = useCallback(() => { refresh().catch(() => setFailed(true)) }, [refresh])
  useEffect(firstLoad, [firstLoad])

  if (failed)
    return (
      <main className="page narrow">
        <h1>The page could not load</h1>
        <p>Check your internet connection, then try again.</p>
        <button className="button" onClick={firstLoad}>Try again</button>
      </main>
    )
  if (!state) return <main className="page narrow"><p role="status">Opening your books…</p></main>
  return <Context.Provider value={{ ...state, whole: state.data, refresh }}>{children}</Context.Provider>
}

export const useStore = () => useContext(Context)!

/** Everything inside sees only this teacher's part of the data. */
export function OnlyTeacher({ teacherId, children }: { teacherId: string; children: ReactNode }) {
  const store = useStore()
  return <Context.Provider value={{ ...store, data: forTeacher(store.data, teacherId) }}>{children}</Context.Provider>
}
