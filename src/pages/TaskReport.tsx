import { Link, useParams } from 'react-router-dom'
import { Photo, Stamp } from '../components'
import { classFor, classLabel, taskProgress } from '../lib/classes'
import { dayName, dayString, isLate } from '../lib/dates'
import { starsFor } from '../lib/progress'
import { useStore } from '../lib/store'
import { subjectClass, type Task } from '../lib/types'

/** One task: who finished it, who has not, and what it asked for. */
export function TaskReport() {
  const { taskId } = useParams()
  const { data } = useStore()
  const task = data.tasks.find((t) => t.id === taskId)
  if (!task) return <><h1>This task is not here</h1><p>It may have been deleted. <Link to="/teacher/work">See all tasks</Link></p></>

  const c = classFor(data, task)
  const { done, left } = taskProgress(data, task)
  const late = isLate(task.due_on)
  const total = done.length + left.length
  return (
    <>
      <p><Link to={`/teacher/work?subject=${encodeURIComponent(task.subject)}`}>All {task.subject} tasks</Link></p>
      <section className={subjectClass(task.subject)}>
        <h1>{task.title}</h1>
        <p className="lead">
          <span className={`tag ${subjectClass(task.subject)}`}>{task.subject}</span> {task.kind[0].toUpperCase() + task.kind.slice(1)} for {c ? classLabel(data, c) : 'a deleted class'}. {late ? 'Was due' : 'Due'} {dayName(task.due_on)}.
        </p>
        <details><summary>See the {task.kind}</summary><TaskContent task={task} /></details>
      </section>
      {total === 0 ? <p>This class has no students yet.</p> : (
        <div className="two">
          <section>
            <h2>Finished ({done.length} of {total})</h2>
            {done.length === 0 && <p>Nobody yet.</p>}
            <ul className="rows">
              {done.map(({ student, result }) => (
                <li key={student.id} className={subjectClass(task.subject)}>
                  <div>
                    <strong>{student.avatar} {student.first_name}</strong>
                    <span>{result.total ? `${result.score} out of ${result.total}. ` : ''}Done {dayName(dayString(new Date(result.submitted_at)))}</span>
                    {result.status === 'submitted' && <span>Not checked yet. <Link to="/teacher/homework">Check homework</Link></span>}
                    {result.feedback && <span>Your note: {result.feedback}</span>}
                    {task.kind === 'homework' && <details><summary>See the photo</summary><Photo result={result} /></details>}
                  </div>
                  <Stamp stars={starsFor(task, result)} />
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2>Not finished ({left.length} of {total})</h2>
            {left.length === 0 && <p>Everyone has finished.</p>}
            <ul className="rows">
              {left.map(({ student, result }) => (
                <li key={student.id} className={subjectClass(task.subject)}>
                  <div><strong>{student.avatar} {student.first_name}</strong>{result && <span>You asked them to try again</span>}</div>
                  {late && <span className="late">Late</span>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  )
}

function TaskContent({ task: { content } }: { task: Task }) {
  return (
    <div className="sheet form">
      {content.instructions && <p className="lines">{content.instructions}</p>}
      {content.video && <p><a href={`https://www.youtube.com/watch?v=${content.video}`} target="_blank" rel="noreferrer">Watch the video</a></p>}
      {content.steps?.map((s, i) => <p key={i} className="lines">{s}</p>)}
      {content.questions?.map((q, i) => (
        <div key={i}>
          <p><strong>{i + 1}. {q.prompt}</strong></p>
          {q.options && <p>Choices: {q.options.join(', ')}</p>}
          <p>Answer: {q.answer}</p>
        </div>
      ))}
    </div>
  )
}
