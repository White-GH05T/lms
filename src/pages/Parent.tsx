import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Photo, Stamp } from '../components'
import { dayName, isLate } from '../lib/dates'
import { finished, goingWell, needsPractice, resultFor, starsFor, toDo, topicScores, type TopicScore } from '../lib/progress'
import { useStore } from '../lib/store'

const names = (list: TopicScore[]) => list.map((t) => t.topic.toLowerCase()).join(', ')

export function Parent() {
  const { data } = useStore()
  const [id, setId] = useState(data.students[0]?.id)
  const child = data.students.find((s) => s.id === id)

  if (!child)
    return (
      <main className="page narrow">
        <h1>No children linked yet</h1>
        <p>Ask your teacher to add the email you signed in with to your child’s details.</p>
        <Link to="/">Go back</Link>
      </main>
    )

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
          <button key={s.id} aria-current={s.id === id} onClick={() => setId(s.id)}>
            <span aria-hidden="true">{s.avatar}</span> {s.first_name}
          </button>
        ))}
        <Link className="tab-end" to="/">Go back</Link>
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
          {todo.length === 0 ? 'All work is finished.' : `${todo.length} to do${late ? `, ${late} of them late` : ''}.`} Grade {child.grade}.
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
                <li key={t.id} className={t.subject.toLowerCase()}>
                  <div><strong>{t.title}</strong><span>{t.subject} {t.kind}</span>{note && <span>Teacher’s note: {note}</span>}</div>
                  <span className={isLate(t.due_on) ? 'late' : ''}>{isLate(t.due_on) ? 'Was due' : 'Due'} {dayName(t.due_on)}</span>
                </li>
              )
            })}
          </ul>
          <p className="quiet">To hand in homework, go back, choose Student and open the homework. You can take the photo there.</p>
        </section>
        <section>
          <h2>Quiz scores by topic</h2>
          {scores.length === 0 && <p>Scores appear after the first quiz.</p>}
          <TopicBars scores={scores} />
        </section>
      </div>

      <section>
        <h2>Finished work</h2>
        {done.length === 0 && <p>Finished work and the teacher’s comments appear here.</p>}
        <ul className="rows">
          {done.map(({ task, result }) => (
            <li key={task.id} className={task.subject.toLowerCase()}>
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
    </main>
  )
}

export function TopicBars({ scores }: { scores: TopicScore[] }) {
  return (
    <ul className="bars">
      {scores.map((t) => (
        <li key={t.subject + t.topic} className={t.subject.toLowerCase()}>
          <span>{t.topic} <small>{t.subject}</small></span>
          <span className="bar" aria-hidden="true"><span style={{ width: `${t.percent}%` }} /></span>
          <strong>{t.percent}%</strong>
        </li>
      ))}
    </ul>
  )
}
