import { useSave } from '../lib/useSave'

/** Says what will be lost, and deletes only after a second click. */
export function ConfirmDelete({ name, button = `Delete ${name}`, lost, change, onClose }: { name: string; button?: string; lost: string; change: () => Promise<void>; onClose: () => void }) {
  const { busy, problem, save } = useSave()
  return (
    <section className="sheet form danger" role="alertdialog" aria-label={`Delete ${name}`} ref={(el) => el?.scrollIntoView({ block: 'nearest' })}>
      <h2>Delete {name}?</h2>
      <p>{lost} You can’t undo this.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="turn">
        <button type="button" className="button light" autoFocus onClick={onClose}>Keep</button>
        <button type="button" className="button delete" disabled={busy} onClick={async () => { if (await save(change)) onClose() }}>{button}</button>
      </div>
    </section>
  )
}

/** "1 task", "3 tasks" */
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
