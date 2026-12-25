import { Link, Navigate, useParams } from 'react-router-dom'
import { KindIcon, Stamp } from '../components'
import { api } from '../lib/api'
import { byName, classesOf } from '../lib/classes'
import { dayName, isLate } from '../lib/dates'
import { finished, resultFor, starsFor, toDo } from '../lib/progress'
import { useStore } from '../lib/store'
import { subjectClass, type Task } from '../lib/types'
import { useCheck } from '../lib/useCheck'
import { ChildDetails } from './ChildDetails'

export function Today() {
  const { studentId } = useParams()
  const { data, refresh } = useStore()
  const student = data.students.find((s) => s.id === studentId)

  // Watches for a Google Meet link until every class has one. Coming back to the page, for
  // example after the call, loads everything once, so new homework is there too.
  const classes = student ? classesOf(data, student) : []
  const linked = (c: { id: string }) => data.meetLinks.some((l) => l.class_id === c.id)
  const missing = !!student && student.online !== false && (classes.length === 0 || !classes.every(linked))
  useCheck(missing, async () => { if ((await api.meetLinks()).some((l) => !linked({ id: l.class_id }))) await refresh() }, refresh)

  if (!student) return <Navigate to="/student" replace />
  if (!student.details_asked) return <main className="page narrow sky"><ChildDetails child={student} /></main>

  const todo = toDo(data, student)
  const done = finished(data, student)
  const stars = done.reduce((sum, f) => sum + starsFor(f.task, f.result), 0)

  const online = student.online === false ? [] : byName(classes).flatMap((c) => {
    const url = data.meetLinks.find((l) => l.class_id === c.id)?.url
    return url ? [{ ...c, url }] : []
  })

  const when = (task: Task) => {
    if (resultFor(data, student, task)?.status === 'redo') return 'Your teacher left you a note'
    return isLate(task.due_on) ? 'Still waiting for you' : `For ${dayName(task.due_on)}`
  }

  return (
    <main className="page sky">
      <header className="student-top">
        <span className="avatar" aria-hidden="true">{student.avatar}</span>
        <div>
          <h1>Hello {student.first_name}</h1>
          <p className="lead">
            {todo.length === 0 ? 'All your work is done. Well done!' : `You have ${todo.length} ${todo.length === 1 ? 'thing' : 'things'} to do.`}
          </p>
        </div>
        <p className="star-count"><span aria-hidden="true">★</span> {stars} {stars === 1 ? 'star' : 'stars'}</p>
      </header>

      {online.length > 0 && (
        <section className="online">
          <h2>Online classes</h2>
          <ul>
            {online.map((c) => (
              <li key={c.id}><a className="button" href={c.url} target="_blank" rel="noreferrer">Join class: {c.name}</a></li>
            ))}
          </ul>
          <p className="quiet">This opens Google Meet. Type your name, then wait for your teacher to let you in.</p>
        </section>
      )}

      <div className="shelf">
        {todo.map((t) => (
          <Link key={t.id} to={t.id} className={`book ${subjectClass(t.subject)}`}>
            <span className="plate">
              <span className="action"><KindIcon kind={t.kind} />{t.subject} {t.kind}</span>
              <strong>{t.title}</strong>
              <span>{when(t)}</span>
            </span>
          </Link>
        ))}
      </div>

      {done.length > 0 && (
        <section>
          <h2>Finished books</h2>
          <ul className="shelf small">
            {done.map(({ task, result }) => (
              <li key={task.id} className={`book ${subjectClass(task.subject)}`}>
                <span className="plate">
                  <strong>{task.title}</strong>
                  <span>{result.feedback ?? (result.status === 'submitted' ? 'Your teacher will check it soon' : task.subject)}</span>
                </span>
                <Stamp stars={starsFor(task, result)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="foot">
        <Link to={`/parent?child=${student.id}`}>For parents</Link>
        {data.students.length > 1 && <Link to="/student">I’m not {student.first_name}</Link>}
      </p>
    </main>
  )
}
