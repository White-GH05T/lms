import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { Logo, Photo } from '../components'
import { PHONE_HOME } from '../config'
import { api } from '../lib/api'
import { byName, classesOf, classFor, classLabel, forTeacher } from '../lib/classes'
import { dayName } from '../lib/dates'
import { readMeet } from '../lib/meet'
import { readPhone, showPhone } from '../lib/phone'
import { lateWork, needsPractice, topicScores, weeklyMessage } from '../lib/progress'
import { OnlyTeacher, useStore } from '../lib/store'
import { subjectClass, type Class, type Data, type Mark, type Result, type Student, type Task } from '../lib/types'
import { useSave } from '../lib/useSave'
import { billFor, money, totalLeft } from '../lib/fees'
import { Classes } from './Classes'
import { ConfirmDelete, count } from './ConfirmDelete'
import { Fees } from './Fees'
import { NewTask } from './NewTask'

/** Homework to check, oldest first. Students who have left the class are skipped. */
const waitingIn = ({ results, students }: Data) =>
  results
    .filter((r) => r.status === 'submitted' && students.some((s) => s.id === r.student_id))
    .sort((a, b) => a.submitted_at.localeCompare(b.submitted_at))

export function Teacher() {
  const { role, data, refresh } = useStore()
  const navigate = useNavigate()
  const isOwner = role === 'owner'
  // The owner can look at one teacher's classes at a time. Empty means the whole tuition.
  const [view, setView] = useState('')
  const shown = data.teachers.some((t) => t.user_id === view) ? view : ''
  const waiting = waitingIn(shown ? forTeacher(data, shown) : data).length

  const part = (page: ReactNode) => (
    <>
      {isOwner && data.teachers.length > 1 && (
        <label className="view">Show
          <select value={shown} onChange={(e) => setView(e.target.value)}>
            <option value="">Every teacher</option>
            {data.teachers.map((t) => <option key={t.user_id} value={t.user_id}>{t.user_id === data.me ? 'My classes' : t.name}</option>)}
          </select>
        </label>
      )}
      {shown ? <OnlyTeacher teacherId={shown}>{page}</OnlyTeacher> : page}
    </>
  )
  return (
    <div className="teacher">
      <header className="teacher-top">
        <Logo />
        <nav className="tabs" aria-label="Teacher">
          <NavLink to="/teacher" end>Overview</NavLink>
          <NavLink to="/teacher/homework">Check homework{waiting > 0 && ` (${waiting})`}</NavLink>
          <NavLink to="/teacher/work">Lessons and tasks</NavLink>
          <NavLink to="/teacher/students">Students</NavLink>
          {isOwner && <NavLink to="/teacher/classes">Classes and teachers</NavLink>}
          {isOwner && <NavLink to="/teacher/fees">Fees</NavLink>}
        </nav>
        <button className="link" onClick={async () => { await api.signOut(); await refresh(); navigate('/') }}>Sign out</button>
      </header>
      <main className="page">
        <Routes>
          <Route index element={part(<Overview />)} />
          <Route path="homework" element={part(<CheckHomework />)} />
          <Route path="work" element={part(<Work />)} />
          <Route path="work/new" element={<NewTask />} />
          <Route path="students" element={part(<Students />)} />
          {isOwner && <Route path="classes" element={<Classes />} />}
          {isOwner && <Route path="fees" element={<Fees />} />}
          <Route path="*" element={<Navigate to="/teacher" replace />} />
        </Routes>
      </main>
    </div>
  )
}

function Overview() {
  const { data } = useStore()
  const waiting = waitingIn(data)
  const lateFees = data.money.fees.map((f) => billFor(data.money, f)).filter((b) => b.late)
  const needHelp = data.students
    .map((s) => ({ student: s, topics: topicScores(data, s).filter(needsPractice), late: lateWork(data, s) }))
    .filter((x) => x.topics.length || x.late.length)
    .sort((a, b) => b.topics.length * 2 + b.late.length - (a.topics.length * 2 + a.late.length))

  return (
    <>
      <section className="summary">
      <h1>{waiting.length ? `${waiting.length} ${waiting.length === 1 ? 'piece' : 'pieces'} of homework to check` : 'All homework is checked'}</h1>
      <p>
        {waiting.length > 0 && <Link className="button" to="homework">Check homework</Link>}{' '}
        <Link className="button light" to="work/new">Add a task</Link>
      </p>
      </section>
      {lateFees.length > 0 && (
        <p className="late-fees"><strong>{money(totalLeft(lateFees))}</strong> in fees is late. <Link to="fees">See fees</Link></p>
      )}
      <OnlineClasses />
      <h2>Students who may need help</h2>
      {needHelp.length === 0 ? <p>Nobody is behind right now.</p> : (
        <div className="scroll">
          <table>
            <thead><tr><th>Student</th><th>Grade</th><th>Finding hard</th><th>Late work</th></tr></thead>
            <tbody>
              {needHelp.map(({ student, topics, late }) => (
                <tr key={student.id}>
                  <th scope="row">{student.avatar} {student.first_name}</th>
                  <td>{student.grade}</td>
                  <td>{topics.map((t) => `${t.topic} ${t.percent}%`).join(', ') || 'None'}</td>
                  <td>{late.map((t) => t.title).join(', ') || 'None'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="quiet">A topic is listed when quiz scores are under 60%.</p>
    </>
  )
}

function OnlineClasses() {
  const { data } = useStore()
  const [editing, setEditing] = useState<Class | null>(null)
  if (data.classes.length === 0) return null
  return (
    <section>
      <h2>Online classes</h2>
      <ul className="rows">
        {byName(data.classes).map((c) => {
          const url = data.meetLinks.find((l) => l.class_id === c.id)?.url
          return (
            <li key={c.id}>
              <div><strong>{classLabel(data, c)}</strong><span>{url ? url.replace('https://', '') : 'No Google Meet link yet'}</span></div>
              <span className="actions">
                <button className="link" aria-label={`${url ? 'Change' : 'Add'} Google Meet link for ${c.name}`} onClick={() => setEditing(c)}>{url ? 'Change link' : 'Add link'}</button>
                {url && <a className="button" href={url} target="_blank" rel="noreferrer" aria-label={`Start class: ${c.name}`}>Start class</a>}
              </span>
            </li>
          )
        })}
      </ul>
      {editing && <MeetLinkForm key={editing.id} c={editing} onClose={() => setEditing(null)} />}
    </section>
  )
}

function MeetLinkForm({ c, onClose }: { c: Class; onClose: () => void }) {
  const { data } = useStore()
  const { busy, problem, setProblem, save } = useSave()
  const old = data.meetLinks.find((l) => l.class_id === c.id)?.url

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const typed = String(new FormData(e.currentTarget).get('link')).trim()
    const url = typed ? readMeet(typed) : null
    if (typed && !url) return setProblem('That is not a Google Meet link. It should look like meet.google.com/abc-defg-hij.')
    if (await save(() => api.setMeetLink(c.id, url))) onClose()
  }
  return (
    <form className="sheet form" onSubmit={submit} ref={(el) => el?.scrollIntoView({ block: 'nearest' })}>
      <h2>Google Meet link for {c.name}</h2>
      <p>Open <a href="https://meet.google.com" target="_blank" rel="noreferrer">meet.google.com</a>, choose New meeting, then Create a meeting for later. Paste the link here. Use a different link for each class.</p>
      <label>Google Meet link<input name="link" autoComplete="off" autoFocus defaultValue={old} placeholder="meet.google.com/abc-defg-hij" /></label>
      {old && <p className="quiet">To remove the link, clear the box and save.</p>}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="turn">
        <button type="button" className="button light" onClick={onClose}>Cancel</button>
        <button className="button" disabled={busy}>Save link</button>
      </div>
    </form>
  )
}

function CheckHomework() {
  const { data } = useStore()
  const waiting = waitingIn(data)
  const result = waiting[0]
  if (!result)
    return <><h1>All homework is checked</h1><p>New homework appears here when a family hands it in.</p></>
  const student = data.students.find((s) => s.id === result.student_id)
  const task = data.tasks.find((t) => t.id === result.task_id)
  return (
    <>
      <h1>{student?.first_name}: {task?.title}</h1>
      <p className="lead">Grade {student?.grade} {task?.subject}. {waiting.length === 1 ? 'This is the last one.' : `${waiting.length} left to check.`}</p>
      <div className="two marking">
        <Photo result={result} />
        <MarkForm key={result.id} result={result} />
      </div>
      <details><summary>What the homework asked for</summary><p>{task?.content.instructions}</p></details>
    </>
  )
}

const STAR_WORDS = ['Keep practising', 'Good work', 'Excellent']

function MarkForm({ result }: { result: Result }) {
  const { refresh } = useStore()
  const [stars, setStars] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(status: Mark['status']) {
    if (status === 'checked' && !stars) return setProblem('Choose the stars first.')
    if (status === 'redo' && !feedback.trim()) return setProblem('Write a note so the child knows what to change.')
    setBusy(true)
    setProblem('')
    try {
      await api.mark(result.id, { status, stars: status === 'checked' ? stars : null, feedback: feedback.trim() || null })
      await refresh()
    } catch {
      setProblem('This did not save. Check your internet connection and try again.')
      setBusy(false)
    }
  }
  return (
    <form className="sheet form" onSubmit={(e) => { e.preventDefault(); save('checked') }}>
      <fieldset>
        <legend>Stars</legend>
        {STAR_WORDS.map((w, i) => (
          <label key={w} className="radio">
            <input type="radio" name="stars" checked={stars === i + 1} onChange={() => setStars(i + 1)} />
            <span className="ink-stars" aria-hidden="true">{'★'.repeat(i + 1)}</span> {w}
          </label>
        ))}
      </fieldset>
      <label>Note to the child<textarea rows={3} value={feedback} onChange={(e) => setFeedback(e.target.value)} /></label>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="turn">
        <button type="button" className="button light" disabled={busy} onClick={() => save('redo')}>Ask to try again</button>
        <button className="button" disabled={busy}>Save stars</button>
      </div>
    </form>
  )
}

function Work() {
  const { data } = useStore()
  const [deleting, setDeleting] = useState<Task | null>(null)
  const tasks = [...data.tasks].sort((a, b) => b.due_on.localeCompare(a.due_on))
  const lostWith = (t: Task) => {
    const work = data.results.filter((r) => r.task_id === t.id).length
    return work ? `This also deletes ${count(work, 'piece')} of work students did for it, with any photos and stars.` : 'No student has done this task yet.'
  }
  return (
    <>
      <div className="title-row"><h1>Lessons and tasks</h1><Link className="button" to="/teacher/work/new">Add a task</Link></div>
      {deleting && <ConfirmDelete key={deleting.id} name={deleting.title} button="Delete task" lost={lostWith(deleting)} change={() => api.removeTask(deleting.id)} onClose={() => setDeleting(null)} />}
      {tasks.length === 0 ? <p>Add your first lesson, quiz or homework to get started.</p> : (
        <div className="scroll">
          <table>
            <thead><tr><th>Title</th><th>Type</th><th>Class</th><th>Subject</th><th>Due</th><th>Finished</th><th><span className="sr-only">Delete</span></th></tr></thead>
            <tbody>
              {tasks.map((t) => {
                const c = classFor(data, t)
                const group = data.students.filter((s) => c?.student_ids.includes(s.id))
                const done = data.results.filter((r) => r.task_id === t.id && r.status !== 'redo' && group.some((s) => s.id === r.student_id)).length
                return (
                  <tr key={t.id}>
                    <th scope="row" className="title">{t.title}</th><td>{t.kind[0].toUpperCase() + t.kind.slice(1)}</td><td>{c && classLabel(data, c)}</td>
                    <td><span className={`tag keep ${subjectClass(t.subject)}`}>{t.subject}</span></td><td className="keep">{dayName(t.due_on)}</td><td className="keep">{done} of {group.length}</td>
                    <td><button className="link" aria-label={`Delete ${t.title}`} onClick={() => setDeleting(t)}>Delete</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

const ANIMALS = ['🐢', '🦊', '🐬', '🐘', '🦉', '🐯', '🐼', '🦁', '🐸', '🐧', '🦋', '🐰']

function Students() {
  const { role, data, whole } = useStore()
  const [copied, setCopied] = useState('')
  const [deleting, setDeleting] = useState<Student | null>(null)
  const [numberFor, setNumberFor] = useState<Student | null>(null)
  const [message, setMessage] = useState<{ student: Student; text: string } | null>(null)
  const students = [...data.students].sort((a, b) => a.grade - b.grade || a.first_name.localeCompare(b.first_name))

  // Counted over the whole tuition, even while looking at one teacher's classes.
  function lostWith(s: Student) {
    const work = whole.results.filter((r) => r.student_id === s.id).length
    const fees = whole.money.fees.filter((f) => f.student_id === s.id)
    const payments = whole.money.payments.filter((p) => fees.some((f) => f.id === p.fee_id)).length
    return `This also deletes ${count(work, 'piece')} of their work, their homework photos, ${count(fees.length, 'month')} of fees and ${count(payments, 'payment record')}.`
  }

  async function copy(student: Student) {
    const text = weeklyMessage(data, student)
    setDeleting(null)
    setNumberFor(null)
    setMessage({ student, text })
    setCopied(await navigator.clipboard.writeText(text).then(() => student.id, () => ''))
  }
  return (
    <>
      <h1>Students</h1>
      {students.length > 0 && (
        <div className="scroll">
          <table>
            <thead><tr><th>Student</th><th>Grade</th><th>Classes</th><th>Secret number</th>{role === 'owner' && <th>Parent’s WhatsApp</th>}<th>Weekly message</th>{role === 'owner' && <th><span className="sr-only">Delete</span></th>}</tr></thead>
            <tbody>
              {students.map((s) => {
                const number = data.contacts.find((c) => c.student_id === s.id)?.whatsapp
                return (
                <tr key={s.id}>
                  <th scope="row">{s.avatar} {s.first_name}</th><td>{s.grade}</td><td>{byName(classesOf(data, s)).map((c) => c.name).join('; ') || 'None yet'}</td><td>{s.pin}</td>
                  {role === 'owner' && (
                    <td>
                      {number && <a className="link" href={`https://wa.me/${number}`} target="_blank" rel="noreferrer" aria-label={`Open WhatsApp chat about ${s.first_name}, ${showPhone(number, PHONE_HOME)}`}>{showPhone(number, PHONE_HOME)}</a>}
                      <button className="link" aria-label={`${number ? 'Change' : 'Add'} WhatsApp number for ${s.first_name}`} onClick={() => { setMessage(null); setDeleting(null); setNumberFor(s) }}>{number ? 'Change' : 'Add number'}</button>
                    </td>
                  )}
                  <td className="keep"><button className="button light" onClick={() => copy(s)} aria-label={`Copy message about ${s.first_name}`}>{copied === s.id ? 'Copied' : 'Copy message'}</button></td>
                  {role === 'owner' && <td><button className="link" aria-label={`Delete ${s.first_name}`} onClick={() => { setMessage(null); setNumberFor(null); setDeleting(s) }}>Delete</button></td>}
                </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {deleting && <ConfirmDelete key={deleting.id} name={deleting.first_name} lost={lostWith(deleting)} change={() => api.removeStudent(deleting.id)} onClose={() => setDeleting(null)} />}
      {numberFor && <WhatsappNumber key={numberFor.id} student={numberFor} onClose={() => setNumberFor(null)} />}
      {message && (
        <section className="sheet" aria-live="polite">
          <h2>Message about {message.student.first_name}</h2>
          <p className="message">{message.text}</p>
          <p className="quiet">{copied ? 'Copied. Paste it into WhatsApp.' : 'Select the text above and copy it into WhatsApp.'}</p>
        </section>
      )}
      {role === 'owner' ? <AddStudent /> : students.length === 0 && <p>You have no students yet. The owner of the tuition adds them to your classes.</p>}
    </>
  )
}

const BAD_NUMBER = `That number does not look right. Type all ${PHONE_HOME.digits} digits, or start with + and the country code.`

function WhatsappNumber({ student, onClose }: { student: Student; onClose: () => void }) {
  const { data } = useStore()
  const { busy, problem, setProblem, save } = useSave()
  const old = data.contacts.find((c) => c.student_id === student.id)?.whatsapp

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const typed = String(new FormData(e.currentTarget).get('whatsapp')).trim()
    const number = typed ? readPhone(typed, PHONE_HOME) : null
    if (typed && !number) return setProblem(BAD_NUMBER)
    if (await save(() => api.setWhatsapp(student.id, number))) onClose()
  }
  return (
    <form className="sheet form" onSubmit={submit} ref={(el) => el?.scrollIntoView({ block: 'nearest' })}>
      <h2>WhatsApp number for {student.first_name}</h2>
      <label>Parent’s WhatsApp number<input name="whatsapp" type="tel" autoComplete="off" autoFocus defaultValue={old && showPhone(old, PHONE_HOME)} /></label>
      {old && <p className="quiet">To remove the number, clear the box and save.</p>}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="turn">
        <button type="button" className="button light" onClick={onClose}>Cancel</button>
        <button className="button" disabled={busy}>Save number</button>
      </div>
    </form>
  )
}

function AddStudent() {
  const { data, refresh } = useStore()
  const [status, setStatus] = useState<{ text: string; bad?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    const name = String(f.get('name')).trim()
    const emails = String(f.get('emails')).split(/[\s,]+/).filter(Boolean)
    if (emails.some((x) => !/^[^@]+@[^@]+\.[^@]+$/.test(x)))
      return setStatus({ text: 'One of the parent emails does not look right.', bad: true })
    const typed = String(f.get('whatsapp')).trim()
    const whatsapp = typed ? readPhone(typed, PHONE_HOME) : null
    if (typed && !whatsapp) return setStatus({ text: BAD_NUMBER, bad: true })
    setBusy(true)
    try {
      await api.addStudent(
        { first_name: name, grade: Number(f.get('grade')), avatar: String(f.get('avatar')), pin: String(f.get('pin')) },
        [...new Set(emails.map((x) => x.toLowerCase()))],
        f.getAll('class').map(String),
        whatsapp,
      )
      form.reset()
      setStatus({ text: `${name} was added.` })
      await refresh()
    } catch {
      setStatus({ text: 'This did not save. Check your internet connection and try again.', bad: true })
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="sheet form" onSubmit={submit}>
      <h2>Add a student</h2>
      <div className="fields">
        <label>First name<input name="name" required maxLength={40} autoComplete="off" /></label>
        <label>Grade<input name="grade" type="number" min={1} max={12} required /></label>
        <label>Secret number (4 digits)<input name="pin" required pattern="[0-9]{4}" title="Four digits" inputMode="numeric" autoComplete="off" /></label>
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
      <label>Parent emails, separated by commas<input name="emails" autoComplete="off" /></label>
      <label>Parent’s WhatsApp number, if you have it<input name="whatsapp" type="tel" autoComplete="off" /></label>
      {status && <p className={status.bad ? 'problem' : 'saved'} role="status">{status.text}</p>}
      <button className="button" disabled={busy}>Add student</button>
    </form>
  )
}
