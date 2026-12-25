import type { FormEvent } from 'react'
import { PHONE_HOME } from '../config'
import { api } from '../lib/api'
import { BAD_NUMBER, readPhone, showPhone } from '../lib/phone'
import { useStore } from '../lib/store'
import { TIMES, type Student } from '../lib/types'
import { useSave } from '../lib/useSave'
import { readStudent, StudentFields } from './StudentFields'

/** Everything about one student in one form. Only owners can save it. */
export function EditStudent({ student, onClose }: { student: Student; onClose: () => void }) {
  const { data } = useStore()
  const { busy, problem, setProblem, save } = useSave()
  const number = data.contacts.find((c) => c.student_id === student.id)?.whatsapp
  const times = student.class_time && !TIMES.includes(student.class_time) ? [student.class_time, ...TIMES] : TIMES

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const text = (name: string) => String(f.get(name) ?? '').trim() || null
    const typed = text('whatsapp')
    const whatsapp = typed && readPhone(typed, PHONE_HOME)
    if (typed && !whatsapp) return setProblem(BAD_NUMBER(PHONE_HOME))
    const { student: basics, classIds } = readStudent(f)
    const online = text('online')
    const changed = { ...basics, school: text('school'), class_time: text('time'), online: online === null ? null : online === 'yes' }
    if (await save(() => api.saveStudent(student.id, changed, classIds, whatsapp))) onClose()
  }
  return (
    <form className="sheet form" onSubmit={submit} ref={(el) => el?.scrollIntoView({ block: 'nearest' })}>
      <h2>Edit {student.first_name}</h2>
      <StudentFields student={student} />
      <div className="fields">
        <label>School<input name="school" maxLength={80} autoComplete="off" defaultValue={student.school ?? ''} /></label>
        <label>Best time for tuition
          <select name="time" defaultValue={student.class_time ?? ''}>
            <option value="">Not answered</option>
            {times.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>Online classes
          <select name="online" defaultValue={student.online === null ? '' : student.online ? 'yes' : 'no'}>
            <option value="">Not answered</option>
            <option value="yes">Yes</option>
            <option value="no">No, hide Join class</option>
          </select>
        </label>
        <label>Parent’s WhatsApp number<input name="whatsapp" type="tel" autoComplete="off" defaultValue={number && showPhone(number, PHONE_HOME)} /></label>
      </div>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="turn">
        <button type="button" className="button light" onClick={onClose}>Cancel</button>
        <button className="button" disabled={busy}>Save</button>
      </div>
    </form>
  )
}
