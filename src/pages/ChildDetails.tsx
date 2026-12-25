import type { FormEvent } from 'react'
import { api } from '../lib/api'
import type { ChildDetails as Details, Student } from '../lib/types'
import { useSave } from '../lib/useSave'

const TIMES = ['Morning', 'Afternoon', 'Evening', 'Any time']

/** Shown once after approval. Everything can be left empty, and changed later from the parent page. */
export function ChildDetails({ child, onClose }: { child: Student; onClose?: () => void }) {
  const { busy, problem, save } = useSave()
  const send = async (details: Details) => { if (await save(() => api.saveDetails(child.id, details))) onClose?.() }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const text = (name: string) => String(f.get(name) ?? '').trim() || null
    send({ grade: Number(text('grade')) || null, school: text('school'), class_time: text('time'), online: f.has('online') ? f.get('online') === 'yes' : null })
  }
  return (
    <form className="sheet form" onSubmit={submit}>
      <h1>About {child.first_name}</h1>
      <p>This helps the teacher. You can leave anything empty.</p>
      <label>Grade
        <select name="grade" defaultValue={child.grade ?? ''}>
          <option value="">Choose</option>
          {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </select>
      </label>
      <label>School<input name="school" maxLength={80} autoComplete="off" defaultValue={child.school ?? ''} /></label>
      <fieldset>
        <legend>Best time for tuition</legend>
        <div className="kinds">
          {TIMES.map((t) => <label key={t} className="radio"><input type="radio" name="time" value={t} defaultChecked={child.class_time === t} /> {t}</label>)}
        </div>
      </fieldset>
      <fieldset>
        <legend>Online classes on Google Meet?</legend>
        <div className="kinds">
          <label className="radio"><input type="radio" name="online" value="yes" defaultChecked={child.online === true} /> Yes</label>
          <label className="radio"><input type="radio" name="online" value="no" defaultChecked={child.online === false} /> No, hide the Join class button</label>
        </div>
      </fieldset>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="turn">
        <button type="button" className="button light" disabled={busy} onClick={() => (onClose ? onClose() : send(child))}>{onClose ? 'Cancel' : 'Skip'}</button>
        <button className="button" disabled={busy}>Save</button>
      </div>
    </form>
  )
}
