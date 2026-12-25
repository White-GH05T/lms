import { byName, classLabel } from '../lib/classes'
import { useStore } from '../lib/store'
import type { NewStudent } from '../lib/types'

const ANIMALS = ['🐢', '🦊', '🐬', '🐘', '🦉', '🐯', '🐼', '🦁', '🐸', '🐧', '🦋', '🐰']

/** The boxes for a new student. Read them back with readStudent. */
export function StudentFields({ name, short }: { name?: string | null; short?: boolean }) {
  const { data } = useStore()
  // The short form gives each new child the next animal, and leaves the grade to the parent.
  const next = short ? data.students.length % ANIMALS.length : 0
  return (
    <>
      <div className="fields">
        <label>Child’s first name<input name="name" required pattern=".*\S.*" maxLength={40} autoComplete="off" defaultValue={name ?? ''} /></label>
        {!short && <label>Grade, if you know it<input name="grade" type="number" min={1} max={12} /></label>}
      </div>
      {short ? <input type="hidden" name="avatar" value={ANIMALS[next]} /> : (
        <fieldset className="animals">
          <legend>Animal</legend>
          {ANIMALS.map((a, i) => <label key={a}><input type="radio" name="avatar" value={a} defaultChecked={i === next} aria-label={`Animal ${a}`} /><span>{a}</span></label>)}
        </fieldset>
      )}
      {data.classes.length > 0 && (
        <fieldset>
          <legend>Classes</legend>
          <div className="rates">
            {byName(data.classes).map((c) => <label key={c.id} className="radio"><input type="checkbox" name="class" value={c.id} /> {classLabel(data, c)}</label>)}
          </div>
          <p className="quiet">The child sees Join class and homework only for the classes you tick.</p>
        </fieldset>
      )}
    </>
  )
}

export const readStudent = (f: FormData): { student: NewStudent; classIds: string[] } => ({
  student: { first_name: String(f.get('name')).trim(), grade: Number(f.get('grade')) || null, avatar: String(f.get('avatar')) },
  classIds: f.getAll('class').map(String),
})
