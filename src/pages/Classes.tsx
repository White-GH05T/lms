import { useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { byName, teacherName } from '../lib/classes'
import { useStore } from '../lib/store'
import type { Class, Teacher } from '../lib/types'
import { useSave } from '../lib/useSave'
import { ConfirmDelete, count } from './ConfirmDelete'

export function Classes() {
  const { data } = useStore()
  const [editing, setEditing] = useState<Class | null>(null)
  const [deleting, setDeleting] = useState<Class | null>(null)
  const classes = byName(data.classes)

  function lostWith(c: Class) {
    const tasks = data.tasks.filter((t) => t.class_id === c.id)
    const work = data.results.filter((r) => tasks.some((t) => t.id === r.task_id)).length
    return `${tasks.length ? `This also deletes its ${count(tasks.length, 'task')} and ${count(work, 'piece')} of work students did for them.` : 'It has no tasks.'} The students stay in your list.`
  }

  return (
    <>
      <div className="title-row">
        <h1>Classes</h1>
        <button className="button" onClick={() => { setDeleting(null); setEditing({ id: crypto.randomUUID(), name: '', teacher_id: data.me!, student_ids: [] }) }}>Add a class</button>
      </div>
      {editing && <ClassForm key={editing.id} start={editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmDelete key={deleting.id} name={deleting.name} lost={lostWith(deleting)} change={() => api.removeClass(deleting.id)} onClose={() => setDeleting(null)} />}
      {classes.length === 0 ? <p>Add your first class, then choose its teacher and students.</p> : (
        <div className="scroll">
          <table>
            <thead><tr><th>Class</th><th>Teacher</th><th>Students</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {classes.map((c) => (
                <tr key={c.id}>
                  <th scope="row">{c.name}</th>
                  <td>{teacherName(data, data.teachers.find((t) => t.user_id === c.teacher_id))}</td>
                  <td>{data.students.filter((s) => c.student_ids.includes(s.id)).map((s) => s.first_name).sort().join(', ') || 'None yet'}</td>
                  <td><button className="link" aria-label={`Change ${c.name}`} onClick={() => { setDeleting(null); setEditing(c); scrollTo(0, 0) }}>Change</button>{' '}<button className="link" aria-label={`Delete ${c.name}`} onClick={() => { setEditing(null); setDeleting(c) }}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Teachers />
    </>
  )
}

function ClassForm({ start, onClose }: { start: Class; onClose: () => void }) {
  const { data } = useStore()
  const { busy, problem, save } = useSave()
  const students = [...data.students].sort((a, b) => a.grade - b.grade || a.first_name.localeCompare(b.first_name))

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const saved = await save(() => api.saveClass({
      id: start.id, name: String(f.get('name')).trim(), teacher_id: String(f.get('teacher')), student_ids: f.getAll('student').map(String),
    }))
    if (saved) onClose()
  }
  return (
    <form className="sheet form" onSubmit={submit}>
      <h2>{start.name ? `Change ${start.name}` : 'Add a class'}</h2>
      <div className="fields">
        <label>Class name<input name="name" required pattern=".*\S.*" maxLength={60} defaultValue={start.name} placeholder="Maths, grade 4" autoComplete="off" /></label>
        <label>Teacher
          <select name="teacher" defaultValue={start.teacher_id}>
            {data.teachers.map((t) => <option key={t.user_id} value={t.user_id}>{teacherName(data, t)}</option>)}
          </select>
        </label>
      </div>
      <fieldset>
        <legend>Students in this class</legend>
        {students.length === 0 && <p>Add students on the Students page first.</p>}
        <div className="rates">
          {students.map((s) => (
            <label key={s.id} className="radio">
              <input type="checkbox" name="student" value={s.id} defaultChecked={start.student_ids.includes(s.id)} /> {s.avatar} {s.first_name}, grade {s.grade}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="quiet">The teacher sees only the students, tasks and homework in their own classes. A student can be in more than one class.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="turn">
        <button type="button" className="button light" onClick={onClose}>Cancel</button>
        <button className="button" disabled={busy}>Save class</button>
      </div>
    </form>
  )
}

function Teachers() {
  const { data } = useStore()
  const { busy, problem, setProblem, save } = useSave()
  const [removing, setRemoving] = useState<string | null>(null)
  const [added, setAdded] = useState('')
  const teachers = [...data.teachers].sort((a, b) => Number(b.user_id === data.me) - Number(a.user_id === data.me) || Number(b.is_owner) - Number(a.is_owner) || a.name.localeCompare(b.name))
  const classNames = (t: Teacher) => byName(data.classes.filter((c) => c.teacher_id === t.user_id)).map((c) => c.name).join('; ')

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    const name = String(f.get('name')).trim()
    let found = false
    setAdded('')
    const saved = await save(async () => { found = await api.addTeacher(name, String(f.get('email')).trim()) })
    if (!saved) return
    if (!found) return setProblem('No sign-in uses that email yet. Add it in Supabase under Authentication > Users first, then try again.')
    form.reset()
    setAdded(name)
  }
  return (
    <>
      <h2>Teachers</h2>
      <ul className="rows">
        {teachers.map((t) => (
          <li key={t.user_id}>
            <div><strong>{teacherName(data, t)}</strong><span>{classNames(t) || 'No classes yet'}</span></div>
            {t.is_owner ? <span>Owner, sees everything</span>
              : classNames(t) ? <span className="quiet">To remove, first give their classes to someone else.</span>
              : removing === t.user_id ? (
                <span>Remove {t.name}? <button className="link" disabled={busy} onClick={() => save(() => api.removeTeacher(t.user_id))}>Yes, remove</button>{' '}<button className="link" onClick={() => setRemoving(null)}>Keep</button></span>
              ) : <button className="link" aria-label={`Remove ${t.name}`} onClick={() => setRemoving(t.user_id)}>Remove</button>}
          </li>
        ))}
      </ul>
      <form className="sheet form" onSubmit={add}>
        <h2>Add a teacher</h2>
        <p>First create their sign-in in Supabase under Authentication &gt; Users. Then enter the same email here.</p>
        <div className="fields">
          <label>Name<input name="name" required pattern=".*\S.*" maxLength={60} autoComplete="off" /></label>
          <label>Email<input name="email" type="email" required autoComplete="off" /></label>
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
        {added && <p className="saved" role="status">{added} was added. Now give them a class above.</p>}
        <button className="button" disabled={busy}>Add teacher</button>
      </form>
    </>
  )
}
