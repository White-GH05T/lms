import { byName, classLabel } from '../lib/classes'
import { useStore } from '../lib/store'
import type { Student } from '../lib/types'

const ANIMALS = ['🐢', '🦊', '🐬', '🐘', '🦉', '🐯', '🐼', '🦁', '🐸', '🐧', '🦋', '🐰']

/** The boxes for a new student. Read them back with readStudent. */
export function StudentFields({ name, grade, pin }: { name?: string | null; grade?: number | null; pin?: string | null }) {
  const { data } = useStore()
  return (
    <>
      <div className="fields">
        <label>First name<input name="name" required pattern=".*\S.*" maxLength={40} autoComplete="off" defaultValue={name ?? ''} /></label>
        <label>Grade<input name="grade" type="number" min={1} max={12} required defaultValue={grade ?? ''} /></label>
        <label>Secret number (4 digits)<input name="pin" required pattern="[0-9]{4}" title="Four digits" inputMode="numeric" autoComplete="off" defaultValue={pin ?? ''} /></label>
      </div>
      <fieldset className="animals">
        <legend>Animal</legend>
        {ANIMALS.map((a, i) => <label key={a}><input type="radio" name="avatar" value={a} defaultChecked={i === 0} aria-label={`Animal ${a}`} /><span>{a}</span></label>)}
      </fieldset>
      {data.classes.length > 0 && (
        <fieldset>
          <legend>Classes</legend>
          <div className="rates">
            {byName(data.classes).map((c) => <label key={c.id} className="radio"><input type="checkbox" name="class" value={c.id} /> {classLabel(data, c)}</label>)}
          </div>
        </fieldset>
      )}
    </>
  )
}

export const readStudent = (f: FormData): { student: Omit<Student, 'id'>; classIds: string[] } => ({
  student: { first_name: String(f.get('name')).trim(), grade: Number(f.get('grade')), avatar: String(f.get('avatar')), pin: String(f.get('pin')) },
  classIds: f.getAll('class').map(String),
})
