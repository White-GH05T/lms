import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { PHONE_HOME } from '../config'
import { api } from '../lib/api'
import { showPhone } from '../lib/phone'
import { useStore } from '../lib/store'
import type { Account } from '../lib/types'
import { useSave } from '../lib/useSave'
import { ConfirmDelete } from './ConfirmDelete'
import { readStudent, StudentFields } from './StudentFields'

const called = (a: Account) => a.name || a.email

export function Accounts() {
  const { data } = useStore()
  const [open, setOpen] = useState<{ account: Account; form: 'approve' | 'stop' | 'delete' } | null>(null)
  const close = () => setOpen(null)
  const waiting = data.accounts.filter((a) => a.status === 'waiting').sort((a, b) => a.created_at.localeCompare(b.created_at))
  const others = data.accounts.filter((a) => a.status !== 'waiting').sort((a, b) => called(a).localeCompare(called(b)))

  const about = (a: Account) => {
    const teacher = data.teachers.find((t) => t.user_id === a.user_id)
    if (teacher) return teacher.is_owner ? 'Owner' : 'Teacher'
    const children = data.students.filter((s) => a.student_ids.includes(s.id)).map((s) => s.first_name).join(', ')
    if (a.status === 'stopped') return 'Access stopped'
    if (a.status === 'approved') return children ? `Sees ${children}` : 'Sees no children yet'
    return a.wants === 'teacher' ? 'Wants to be a teacher' : a.child_name ? `Parent of ${a.child_name}${a.grade ? `, grade ${a.grade}` : ''}` : 'Parent'
  }
  const row = (a: Account) => {
    const teacher = data.teachers.some((t) => t.user_id === a.user_id)
    return (
      <li key={a.user_id}>
        <div>
          <strong>{called(a)}</strong>
          <span>{about(a)}</span>
          <span>{[a.name && a.email, a.whatsapp && showPhone(a.whatsapp, PHONE_HOME)].filter(Boolean).join(', ')}</span>
        </div>
        {!teacher && (
          <span className="actions">
            {a.status === 'approved'
              ? <button className="link" aria-label={`Stop access for ${called(a)}`} onClick={() => setOpen({ account: a, form: 'stop' })}>Stop access</button>
              : <button className="link" aria-label={`Delete ${called(a)}`} onClick={() => setOpen({ account: a, form: 'delete' })}>Delete</button>}
            {a.status === 'approved'
              ? <button className="link" aria-label={`Change ${called(a)}`} onClick={() => setOpen({ account: a, form: 'approve' })}>Change</button>
              : <button className="button" aria-label={`Approve ${called(a)}`} onClick={() => setOpen({ account: a, form: 'approve' })}>Approve</button>}
          </span>
        )}
      </li>
    )
  }

  return (
    <>
      <h1>Accounts</h1>
      {open?.form === 'approve' && <Approve key={open.account.user_id} account={open.account} onClose={close} />}
      {open?.form === 'stop' && <Stop key={open.account.user_id} account={open.account} onClose={close} />}
      {open?.form === 'delete' && (
        <ConfirmDelete key={open.account.user_id} name={called(open.account)} button="Delete account" onClose={close}
          lost="This deletes their email and password, so they can’t sign in. Students and their work stay." change={() => api.removeAccount(open.account.user_id)} />
      )}
      <section>
        <h2>Waiting for you</h2>
        {waiting.length ? <ul className="rows">{waiting.map(row)}</ul> : <p>Nobody is waiting. New people appear here after they register on the sign-in page.</p>}
      </section>
      <section>
        <h2>Everyone else</h2>
        <ul className="rows">{others.map(row)}</ul>
        <p className="quiet">To remove a teacher, go to <Link to="/teacher/classes">Classes and teachers</Link>.</p>
      </section>
    </>
  )
}

function Approve({ account, onClose }: { account: Account; onClose: () => void }) {
  const { data } = useStore()
  const { busy, problem, setProblem, save } = useSave()
  const isNew = account.status !== 'approved'
  const sameName = data.students.some((s) => s.first_name.toLowerCase() === account.child_name?.toLowerCase())
  const [teacher, setTeacher] = useState(account.wants === 'teacher' && isNew)
  const [adding, setAdding] = useState(isNew && !sameName && account.student_ids.length === 0)
  const students = [...data.students].sort((a, b) => a.grade - b.grade || a.first_name.localeCompare(b.first_name))

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const studentIds = teacher ? [] : f.getAll('student').map(String)
    const added = !teacher && adding ? readStudent(f) : null
    if (!teacher && !added && !studentIds.length) return setProblem('Choose at least one child.')
    if (await save(() => api.approve(account.user_id, teacher, studentIds, added))) onClose()
  }
  return (
    <form className="sheet form" onSubmit={submit} ref={(el) => el?.scrollIntoView({ block: 'nearest' })}>
      <h2>{isNew ? 'Approve' : 'Change'} {called(account)}</h2>
      {isNew && (
        <p className="note"><strong>Do you know this person?</strong>Anyone can type any name and email. If you are not sure, call or message the parent on a number you already have.</p>
      )}
      <fieldset>
        <legend>This person is a</legend>
        <label className="radio"><input type="radio" name="kind" checked={!teacher} onChange={() => setTeacher(false)} /> Parent or guardian</label>
        <label className="radio"><input type="radio" name="kind" checked={teacher} onChange={() => setTeacher(true)} /> Teacher</label>
      </fieldset>
      {teacher ? <p>They see nothing until you give them a class on Classes and teachers.</p> : (
        <>
          <fieldset>
            <legend>Their children</legend>
            {isNew && sameName && <p>You already have a student called {account.child_name}. Tick that name if it is the same child.</p>}
            <div className="rates">
              {students.map((s) => (
                <label key={s.id} className="radio"><input type="checkbox" name="student" value={s.id} defaultChecked={account.student_ids.includes(s.id)} /> {s.avatar} {s.first_name}, grade {s.grade}</label>
              ))}
              {isNew && <label className="radio"><input type="checkbox" checked={adding} onChange={(e) => setAdding(e.target.checked)} /> Add a new student</label>}
            </div>
          </fieldset>
          {adding && <StudentFields name={account.child_name} grade={account.grade} pin={account.pin} />}
        </>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="turn">
        <button type="button" className="button light" onClick={onClose}>Cancel</button>
        <button className="button" disabled={busy}>{isNew ? 'Approve account' : 'Save'}</button>
      </div>
    </form>
  )
}

function Stop({ account, onClose }: { account: Account; onClose: () => void }) {
  const { busy, problem, save } = useSave()
  return (
    <section className="sheet form" role="alertdialog" aria-label={`Stop access for ${called(account)}`} ref={(el) => el?.scrollIntoView({ block: 'nearest' })}>
      <h2>Stop access for {called(account)}?</h2>
      <p>They and their children can’t open the app with this account. Nothing is deleted, and you can approve them again later.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="turn">
        <button type="button" className="button light" autoFocus onClick={onClose}>Cancel</button>
        <button type="button" className="button" disabled={busy} onClick={async () => { if (await save(() => api.stopAccount(account.user_id))) onClose() }}>Stop access</button>
      </div>
    </section>
  )
}
