import { byName, classLabel } from '../lib/classes'
import { useStore } from '../lib/store'
import type { NewStudent, Student } from '../lib/types'

const ANIMALS = ['🐢', '🦊', '🐬', '🐘', '🦉', '🐯', '🐼', '🦁', '🐸', '🐧', '🦋', '🐰']

/** The boxes for a new student, or for one who is being edited. Read them back with readStudent. */
export function StudentFields({ name, short, student }: { name?: string | null; short?: boolean; student?: Student }) {
  // Every class, even while looking at one teacher's, so that saving can't drop a class that is hidden.
  const { whole } = useStore()
  // The short form gives each new child the next animal, and leaves the grade to the parent.
  const animal = student?.avatar ?? ANIMALS[short ? whole.students.length % ANIMALS.length : 0]
  const animals = ANIMALS.includes(animal) ? ANIMALS : [animal, ...ANIMALS]
  return (
    <>
      <div className="fields">
        <label>Child’s first name<input name="name" required pattern=".*\S.*" maxLength={40} autoComplete="off" defaultValue={student?.first_name ?? name ?? ''} /></label>
        {!short && <label>Grade, if you know it<input name="grade" type="number" min={1} max={12} defaultValue={student?.grade ?? ''} /></label>}
      </div>
      {short ? <input type="hidden" name="avatar" value={animal} /> : (
        <fieldset className="animals">
          <legend>Animal</legend>
          {animals.map((a) => <label key={a}><input type="radio" name="avatar" value={a} defaultChecked={a === animal} aria-label={`Animal ${a}`} /><span>{a}</span></label>)}
        </fieldset>
      )}
      {whole.classes.length > 0 && (
        <fieldset>
          <legend>Classes</legend>
          <div className="rates">
            {byName(whole.classes).map((c) => <label key={c.id} className="radio"><input type="checkbox" name="class" value={c.id} defaultChecked={!!student && c.student_ids.includes(student.id)} /> {classLabel(whole, c)}</label>)}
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
