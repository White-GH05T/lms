import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { PHONE_HOME } from '../config'
import { api } from '../lib/api'
import { byGrade, nameAndGrade } from '../lib/classes'
import { showPhone } from '../lib/phone'
import { useStore } from '../lib/store'
import type { Account } from '../lib/types'
import { useSave } from '../lib/useSave'
import { tellApproved } from '../lib/whatsapp'
import { ConfirmDelete } from './ConfirmDelete'
import { Invite } from './Invite'
import { readStudent, StudentFields } from './StudentFields'

const called = (a: Account) => a.name || (a.child_name ? `${a.child_name}’s parent` : a.email)

export function Accounts() {
  const { data } = useStore()
  const [open, setOpen] = useState<{ account: Account; form: 'approve' | 'approved' | 'stop' | 'delete' } | null>(null)
  const close = () => setOpen(null)
  const waiting = data.accounts.filter((a) => a.status === 'waiting').sort((a, b) => a.created_at.localeCompare(b.created_at))
  const others = data.accounts.filter((a) => a.status !== 'waiting').sort((a, b) => called(a).localeCompare(called(b)))

  const about = (a: Account) => {
    const teacher = data.teachers.find((t) => t.user_id === a.user_id)
    if (teacher) return teacher.is_owner ? 'Owner' : 'Teacher'
    const children = data.students.filter((s) => a.student_ids.includes(s.id)).map((s) => s.first_name).join(', ')
    if (a.status === 'stopped') return 'Access stopped'
    if (a.status === 'approved') return children ? `Sees ${children}` : 'Sees no children yet'
    return a.wants === 'teacher' ? 'Wants to be a teacher' : a.child_name ? `Parent of ${a.child_name}` : 'Parent'
  }
  const row = (a: Account) => {
    const teacher = data.teachers.some((t) => t.user_id === a.user_id)
    return (
      <li key={a.user_id}>
        <div>
          <strong>{called(a)}</strong>
          <span>{about(a)}</span>
          <span>{[called(a) !== a.email && a.email, a.whatsapp && showPhone(a.whatsapp, PHONE_HOME)].filter(Boolean).join(', ')}</span>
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
      {open?.form === 'approve' && <Approve key={open.account.user_id} account={open.account} onClose={close}
        onApproved={() => setOpen({ account: open.account, form: 'approved' })} />}
      {open?.form === 'approved' && <Approved account={open.account} onClose={close} />}
      {open?.form === 'stop' && <Stop key={open.account.user_id} account={open.account} onClose={close} />}
      {open?.form === 'delete' && (
        <ConfirmDelete key={open.account.user_id} name={called(open.account)} button="Delete account" onClose={close}
          lost="This deletes their email and password, so they can’t sign in. Students and their work stay." change={() => api.removeAccount(open.account.user_id)} />
      )}
      <section>
        <h2>Waiting for you</h2>
        {waiting.length ? <ul className="rows">{waiting.map(row)}</ul> : <p>Nobody is waiting. New people appear here after they register.</p>}
      </section>
      <Invite />
      <section>
        <h2>Everyone else</h2>
        <ul className="rows">{others.map(row)}</ul>
        <p className="quiet">To remove a teacher, go to <Link to="/teacher/classes">Classes and teachers</Link>.</p>
      </section>
    </>
  )
}

function Approve({ account, onClose, onApproved }: { account: Account; onClose: () => void; onApproved: () => void }) {
  const { data } = useStore()
  const { busy, problem, setProblem, save } = useSave()
  const isNew = account.status !== 'approved'
  const sameName = data.students.some((s) => s.first_name.toLowerCase() === account.child_name?.toLowerCase())
  const [teacher, setTeacher] = useState(account.wants === 'teacher' && isNew)
  const [adding, setAdding] = useState(isNew && !sameName && account.student_ids.length === 0)
  // Most people are a parent with one new child. The other choices are then folded away.
  const [simple] = useState(adding && !teacher)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const studentIds = teacher ? [] : f.getAll('student').map(String)
    const added = !teacher && adding ? readStudent(f) : null
    if (!teacher && !added && !studentIds.length) return setProblem('Choose at least one child.')
    if (!(await save(() => api.approve(account.user_id, teacher, studentIds, added)))) return
    if (!isNew) return onClose()
    onApproved()
    // Some browsers block this. The next box has a button that does the same.
    const message = tellApproved({ ...account, wants: teacher ? 'teacher' : 'family' })
    if (message) window.open(message, '_blank', 'noopener')
  }
  const choices = (
    <>
      <fieldset>
        <legend>This person is a</legend>
        <label className="radio"><input type="radio" name="kind" checked={!teacher} onChange={() => setTeacher(false)} /> Parent or guardian</label>
        <label className="radio"><input type="radio" name="kind" checked={teacher} onChange={() => setTeacher(true)} /> Teacher</label>
      </fieldset>
      {teacher ? <p>They see nothing until you give them a class on Classes and teachers.</p> : (
        <fieldset>
          <legend>Their children</legend>
          {isNew && sameName && <p>You already have a student called {account.child_name}. Tick that name if it is the same child.</p>}
          <div className="rates">
            {byGrade(data.students).map((s) => (
              <label key={s.id} className="radio"><input type="checkbox" name="student" value={s.id} defaultChecked={account.student_ids.includes(s.id)} /> {s.avatar} {nameAndGrade(s)}</label>
            ))}
            {isNew && <label className="radio"><input type="checkbox" checked={adding} onChange={(e) => setAdding(e.target.checked)} /> Add a new student</label>}
          </div>
        </fieldset>
      )}
    </>
  )
  const child = !teacher && adding && <StudentFields short name={account.child_name} />
  return (
    <form className="sheet form" onSubmit={submit} ref={(el) => el?.scrollIntoView({ block: 'nearest' })}>
      <h2>{isNew ? 'Approve' : 'Change'} {called(account)}</h2>
      {isNew && (
        <p className="note"><strong>Do you know this person?</strong>
          {account.whatsapp ? `Check that their WhatsApp message came from ${showPhone(account.whatsapp, PHONE_HOME)}. ` : ''}Anyone can type any name and email. If you are not sure, call them first.
        </p>
      )}
      {simple ? <>{child}<details><summary>Child already in your list, or a teacher?</summary><div className="form">{choices}</div></details></> : <>{choices}{child}</>}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="turn">
        <button type="button" className="button light" onClick={onClose}>Cancel</button>
        <button className="button" disabled={busy}>{isNew ? 'Approve account' : 'Save'}</button>
      </div>
    </form>
  )
}

function Approved({ account, onClose }: { account: Account; onClose: () => void }) {
  const { data } = useStore()
  const wants = data.teachers.some((t) => t.user_id === account.user_id) ? 'teacher' : 'family'
  const message = tellApproved({ ...account, wants })
  return (
    <section className="sheet form" role="status" ref={(el) => el?.scrollIntoView({ block: 'nearest' })}>
      <h2>{called(account)} is approved</h2>
      <p>{message ? 'Tell them on WhatsApp. The message is already typed. Just press Send.' : 'They gave no WhatsApp number, so tell them yourself.'}</p>
      <div className="turn">
        <button type="button" className="button light" onClick={onClose}>Close</button>
        {message && <a className="button" href={message} target="_blank" rel="noreferrer">Send WhatsApp message</a>}
      </div>
    </section>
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
