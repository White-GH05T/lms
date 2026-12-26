import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { byName, classLabel } from '../lib/classes'
import { addDays } from '../lib/dates'
import { useStore } from '../lib/store'
import { SUBJECTS, type Kind, type Question, type Subject, type TaskContent } from '../lib/types'

const KINDS: [Kind, string][] = [['lesson', 'Lesson'], ['quiz', 'Quiz'], ['homework', 'Homework']]
interface Draft { prompt: string; answer: string; others: string; why: string }
const blank: Draft = { prompt: '', answer: '', others: '', why: '' }

/** Accepts any usual YouTube link and returns the video's id. */
function youTubeId(link: string) {
  return link.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/)?.[1]
}

function toQuestion(d: Draft): Question {
  const answer = d.answer.trim()
  const others = d.others.split(/[,،]/).map((x) => x.trim()).filter((x) => x && x !== answer)
  const options = [...new Set([answer, ...others])]
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[options[i], options[j]] = [options[j], options[i]]
  }
  return { prompt: d.prompt.trim(), answer, ...(others.length && { options }), ...(d.why.trim() && { why: d.why.trim() }) }
}

export function NewTask() {
  const { role, data, refresh } = useStore()
  const navigate = useNavigate()
  const [kind, setKind] = useState<Kind>('lesson')
  const [questions, setQuestions] = useState<Draft[]>([blank])
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const topics = [...new Set(data.tasks.map((t) => t.topic))].sort()
  const edit = (i: number, part: Partial<Draft>) => setQuestions(questions.map((q, j) => (i === j ? { ...q, ...part } : q)))

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const text = (name: string) => String(f.get(name) ?? '').trim()
    const content: TaskContent = {}
    if (kind === 'lesson') {
      content.steps = text('steps').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)
      if (text('video')) {
        content.video = youTubeId(text('video'))
        if (!content.video) return setProblem('That video link was not recognised. Paste a YouTube link.')
      }
    }
    if (kind === 'quiz') content.questions = questions.map(toQuestion)
    if (kind === 'homework') content.instructions = text('instructions')
    setBusy(true)
    setProblem('')
    try {
      await api.addTask({
        kind, content, class_id: text('class'), subject: text('subject') as Subject,
        topic: text('topic'), title: text('title'), due_on: text('due_on'),
      })
      await refresh()
      navigate('/teacher/work')
    } catch {
      setProblem('This did not save. Check your internet connection and try again.')
      setBusy(false)
    }
  }

  if (data.classes.length === 0)
    return (
      <>
        <h1>Add a class first</h1>
        <p>{role === 'owner' ? <>Work is set for a class. <Link to="/teacher/classes">Go to Classes</Link></> : 'You have no classes yet. Ask the owner of the tuition to give you one.'}</p>
      </>
    )
  return (
    <form className="form new-task" onSubmit={submit}>
      <h1>Add a task</h1>
      <fieldset className="kinds">
        <legend>Type</legend>
        {KINDS.map(([k, name]) => (
          <label key={k} className="radio"><input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} /> {name}</label>
        ))}
      </fieldset>
      <div className="fields">
        <label>Title<input dir="auto" name="title" required maxLength={80} /></label>
        <label>Topic<input name="topic" required list="topics" maxLength={40} /></label>
        <datalist id="topics">{topics.map((t) => <option key={t}>{t}</option>)}</datalist>
        <label>Subject<select name="subject">{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Class<select name="class">{byName(data.classes).map((c) => <option key={c.id} value={c.id}>{classLabel(data, c)}</option>)}</select></label>
        <label>Due<input name="due_on" type="date" defaultValue={addDays(2)} required /></label>
      </div>

      {kind === 'lesson' && (
        <>
          <label>Lesson text<textarea dir="auto" name="steps" rows={9} required placeholder={'Keep each page to one or two short sentences.\n\nLeave an empty line to start a new page.'} /></label>
          <label>YouTube link, if there is a video<input name="video" type="url" /></label>
        </>
      )}
      {kind === 'homework' && <label>What should the child do?<textarea dir="auto" name="instructions" rows={5} required /></label>}
      {kind === 'quiz' && (
        <>
          {questions.map((q, i) => (
            <fieldset key={i} className="sheet question">
              <legend>Question {i + 1}</legend>
              <label>Question<input dir="auto" required value={q.prompt} onChange={(e) => edit(i, { prompt: e.target.value })} /></label>
              <div className="fields">
                <label>Right answer<input dir="auto" required pattern=".*\S.*" value={q.answer} onChange={(e) => edit(i, { answer: e.target.value })} /></label>
                <label>Wrong answers, separated by commas<input dir="auto" value={q.others} onChange={(e) => edit(i, { others: e.target.value })} /></label>
              </div>
              <label>Explanation shown afterwards<input dir="auto" value={q.why} onChange={(e) => edit(i, { why: e.target.value })} /></label>
              {questions.length > 1 && <button type="button" className="link" onClick={() => setQuestions(questions.filter((_, j) => j !== i))}>Remove question {i + 1}</button>}
            </fieldset>
          ))}
          <p className="quiet">Leave the wrong answers empty if the child should type the answer.</p>
          <button type="button" className="button light" onClick={() => setQuestions([...questions, blank])}>Add another question</button>
        </>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <button className="button" disabled={busy}>Save {kind}</button>
    </form>
  )
}
