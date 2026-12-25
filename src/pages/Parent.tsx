import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { Photo, SignOut, Stamp } from '../components'
import { classesOf } from '../lib/classes'
import { dayName, isLate } from '../lib/dates'
import { finished, goingWell, needsPractice, resultFor, starsFor, toDo, topicScores, type TopicScore } from '../lib/progress'
import { billStatus, billsFor, money, monthName, totalLeft, unpaid } from '../lib/fees'
import { useStore } from '../lib/store'
import { subjectClass, type FeeData, type Student } from '../lib/types'
import { ChildDetails } from './ChildDetails'

const names = (list: TopicScore[]) => list.map((t) => t.topic.toLowerCase()).join(', ')

export function Parent() {
  const { data } = useStore()
  const [query, setQuery] = useSearchParams()
  const id = query.get('child') ?? data.students[0]?.id
  const [editing, setEditing] = useState(false)
  const child = data.students.find((s) => s.id === id)

  if (!child) return <Navigate to="/student" replace />

  const todo = toDo(data, child)
  const done = finished(data, child)
  const scores = topicScores(data, child)
  const well = scores.filter(goingWell)
  const practice = scores.filter(needsPractice)
  const late = todo.filter((t) => isLate(t.due_on)).length

  return (
    <main className="page">
      <nav className="tabs" aria-label="Children">
        {data.students.map((s) => (
          <button key={s.id} aria-current={s.id === id} onClick={() => { setEditing(false); setQuery({ child: s.id }, { replace: true }) }}>
            <span aria-hidden="true">{s.avatar}</span> {s.first_name}
          </button>
        ))}
        <Link className="tab-end" to={`/student/${child.id}`}>Go back</Link>
      </nav>

      <section className="summary">
        <span className="avatar" aria-hidden="true">{child.avatar}</span>
        <h1>
          {scores.length === 0 ? `${child.first_name} has not taken a quiz yet.`
            : well.length && practice.length ? `${child.first_name} is doing well in ${names(well)}, and needs practice in ${names(practice)}.`
            : well.length ? `${child.first_name} is doing well in ${names(well)}.`
            : practice.length ? `${child.first_name} needs practice in ${names(practice)}.`
            : `${child.first_name} is making steady progress.`}
        </h1>
        <p className="lead">
          {todo.length === 0 ? 'All work is finished.' : `${todo.length} to do${late ? `, ${late} of them late` : ''}.`}{child.grade ? ` Grade ${child.grade}.` : ''}
        </p>
        <p>
          {classesOf(data, child).length > 0 && `Classes: ${classesOf(data, child).map((c) => c.name).join('; ')}`}
        </p>
      </section>

      <div className="two">
        <section>
          <h2>Still to do</h2>
          {todo.length === 0 && <p>Nothing right now.</p>}
          <ul className="rows">
            {todo.map((t) => {
              const note = resultFor(data, child, t)?.feedback
              return (
                <li key={t.id} className={subjectClass(t.subject)}>
                  <div><strong>{t.title}</strong><span>{t.subject} {t.kind}</span>{note && <span>Teacher’s note: {note}</span>}</div>
                  <span className={isLate(t.due_on) ? 'late' : ''}>{isLate(t.due_on) ? 'Was due' : 'Due'} {dayName(t.due_on)}</span>
                </li>
              )
            })}
          </ul>
          {todo.length > 0 && <p className="quiet">To hand in homework, open it on <Link to={`/student/${child.id}`}>{child.first_name}’s page</Link> and take a photo.</p>}
        </section>
        <section>
          <h2>Quiz scores by topic</h2>
          {scores.length === 0 && <p>Scores appear after the first quiz.</p>}
          <TopicBars scores={scores} />
        </section>
      </div>

      <ChildFees data={data.money} child={child} />

      <section>
        <h2>Finished work</h2>
        {done.length === 0 && <p>Finished work and the teacher’s comments appear here.</p>}
        <ul className="rows">
          {done.map(({ task, result }) => (
            <li key={task.id} className={subjectClass(task.subject)}>
              <div>
                <strong>{task.title}</strong>
                <span>{task.subject} {task.kind}{result.total ? `, ${result.score} out of ${result.total}` : ''}</span>
                {result.feedback && <span>Teacher’s note: {result.feedback}</span>}
                {task.kind === 'homework' && <details><summary>See the photo</summary><Photo result={result} /></details>}
              </div>
              <Stamp stars={starsFor(task, result)} />
            </li>
          ))}
        </ul>
      </section>

      {editing ? <ChildDetails key={child.id} child={child} onClose={() => setEditing(false)} /> : (
        <p className="foot">
          <button className="link" onClick={() => setEditing(true)}>Change {child.first_name}’s details</button>
          <SignOut />
        </p>
      )}
    </main>
  )
}

function ChildFees({ data, child }: { data: FeeData; child: Student }) {
  const bills = billsFor(data, child)
  if (bills.length === 0) return null
  const owed = unpaid(bills)
  return (
    <section>
      <h2>Fees</h2>
      <p className="lead">
        {owed.length === 0 ? 'All fees are paid. Thank you!' : <><strong>{money(totalLeft(bills))}</strong> left to pay.</>}
      </p>
      <ul className="rows">
        {bills.map((b) => (
          <li key={b.fee.id}>
            <div>
              <strong>{monthName(b.fee.month)}: {money(b.fee.amount)}</strong>
              {b.payments.map((p) => <span key={p.id}>{money(p.amount)} received {dayName(p.paid_on)} ({p.method})</span>)}
              {b.left > 0 && <span>{money(b.left)} {b.late ? 'was due' : 'due'} {dayName(b.fee.due_on)}</span>}
            </div>
            <FeeTag status={billStatus(b)} />
          </li>
        ))}
      </ul>
      {owed.length > 0 && <p className="quiet">Pay your teacher directly. The payment appears here once your teacher records it.</p>}
    </section>
  )
}

export const FeeTag = ({ status }: { status: string }) => <span className={`tag fee-${status.toLowerCase().replace(' ', '-')}`}>{status}</span>

export function TopicBars({ scores }: { scores: TopicScore[] }) {
  return (
    <ul className="bars">
      {scores.map((t) => (
        <li key={t.subject + t.topic} className={subjectClass(t.subject)}>
          <span>{t.topic} <small>{t.subject}</small></span>
          <span className="bar" aria-hidden="true"><span style={{ width: `${t.percent}%` }} /></span>
          <strong>{t.percent}%</strong>
        </li>
      ))}
    </ul>
  )
}
