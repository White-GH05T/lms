import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { Confetti, ReadAloud, Stamp, Steps } from '../components'
import { api } from '../lib/api'
import { shrinkPhoto } from '../lib/photo'
import { resultFor, starsFor } from '../lib/progress'
import { useStore } from '../lib/store'
import { subjectClass, type HandIn, type Question, type Student, type Task } from '../lib/types'

type Finish = (work: Pick<HandIn, 'score' | 'total' | 'photo'>) => Promise<void>
interface PartProps { task: Task; student: Student; finish: Finish }

export function TaskPage() {
  const { studentId, taskId } = useParams()
  const { data, refresh } = useStore()
  const [stamp, setStamp] = useState<{ stars: number; message: string } | null>(null)
  const student = data.students.find((s) => s.id === studentId)
  const task = data.tasks.find((t) => t.id === taskId)
  if (!student) return <Navigate to="/student" replace />
  if (!task) return <Navigate to={`/student/${student.id}`} replace />

  const finish: Finish = async (work) => {
    await api.handIn({ task, student, ...work })
    const stars = starsFor(task, { score: work.score ?? null, total: work.total ?? null, stars: null })
    const message =
      task.kind === 'quiz' ? `You got ${work.score} out of ${work.total}.`
      : task.kind === 'homework' ? 'Your teacher will check it soon.'
      : 'You finished the lesson.'
    setStamp({ stars, message })
    // The work is saved. If this reload fails, the next one will catch up.
    refresh().catch(() => {})
  }

  const Part = { lesson: Lesson, quiz: Quiz, homework: Homework }[task.kind]
  const back = `/student/${student.id}`
  return (
    <main className={`open-book ${subjectClass(task.subject)}`}>
      <header className="book-top">
        <Link to={back}>My books</Link>
        <h1>{task.title}</h1>
      </header>
      <div className="leaf">
        {stamp ? (
          <div className="finish" role="status">
            <div className="burst"><Confetti /><Stamp stars={stamp.stars} big /></div>
            <h2>Well done, {student.first_name}!</h2>
            <p className="lead">{stamp.message}</p>
            <Link className="button" to={back}>Back to my books</Link>
          </div>
        ) : (
          <Part task={task} student={student} finish={finish} />
        )}
      </div>
    </main>
  )
}

const NOT_SENT = 'Your work did not send. Check the internet, then try again.'

function Lesson({ task, finish }: PartProps) {
  const steps = task.content.steps ?? []
  const [at, setAt] = useState(0)
  const [state, setState] = useState<'ready' | 'busy' | 'failed'>('ready')
  const last = at >= steps.length - 1

  async function next() {
    if (!last) return setAt(at + 1)
    setState('busy')
    await finish({}).catch(() => setState('failed'))
  }
  return (
    <>
      {at === 0 && task.content.video && (
        <iframe
          className="video" title={task.title} allowFullScreen
          src={`https://www.youtube-nocookie.com/embed/${task.content.video}?rel=0`}
        />
      )}
      <p className="count">Page {at + 1} of {steps.length}<Steps at={at} total={steps.length} /></p>
      <p className="big-text" dir="auto" aria-live="polite">{steps[at]}</p>
      <ReadAloud text={steps[at] ?? ''} />
      {state === 'failed' && <p className="problem" role="alert">{NOT_SENT}</p>}
      <div className="turn">
        {at > 0 ? <button className="button light" onClick={() => setAt(at - 1)}>Go back</button> : <span />}
        <button className="button" disabled={state === 'busy'} onClick={next}>{last ? 'I’m finished' : 'Next page'}</button>
      </div>
    </>
  )
}

const tidy = (s: string) => s.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ')
const isRight = (q: Question, answer: string) => tidy(q.answer) === tidy(answer)

function Quiz({ task, student, finish }: PartProps) {
  const questions = task.content.questions ?? []
  const key = `quiz/${student.id}/${task.id}`
  // Answers are kept on this device until the quiz is sent, so a closed tab loses nothing.
  const [answers, setAnswers] = useState<string[]>(() => JSON.parse(localStorage.getItem(key) ?? '[]'))
  const [at, setAt] = useState(() => Math.min(answers.length, questions.length - 1))
  const [typed, setTyped] = useState('')
  const [state, setState] = useState<'ready' | 'busy' | 'failed'>('ready')
  const nextButton = useRef<HTMLButtonElement>(null)

  const q = questions[at]
  const answer: string | undefined = answers[at]
  const answered = answer !== undefined
  const last = at === questions.length - 1
  useEffect(() => { if (answered) nextButton.current?.focus() }, [answered, at])
  if (!q) return <p className="big-text">This quiz has no questions yet.</p>

  function choose(value: string) {
    const all = [...answers, value]
    localStorage.setItem(key, JSON.stringify(all))
    setAnswers(all)
  }
  async function next() {
    if (!last) { setTyped(''); return setAt(at + 1) }
    setState('busy')
    try {
      await finish({ score: questions.filter((x, i) => isRight(x, answers[i])).length, total: questions.length })
      localStorage.removeItem(key)
    } catch {
      setState('failed')
    }
  }
  const right = answered && isRight(q, answer)

  return (
    <>
      <p className="count">Question {at + 1} of {questions.length}<Steps at={at} total={questions.length} /></p>
      <h2 className="big-text" dir="auto">{q.prompt}</h2>
      <ReadAloud text={[q.prompt, ...(q.options ?? [])].join('. ')} />
      {q.options ? (
        <div className="options">
          {q.options.map((o) => {
            const mark = !answered ? '' : isRight(q, o) ? ' right' : o === answer ? ' wrong' : ' faded'
            return <button key={o} dir="auto" className={`option${mark}`} disabled={answered} onClick={() => choose(o)}>{o}</button>
          })}
        </div>
      ) : (
        <form className="typed" onSubmit={(e: FormEvent) => { e.preventDefault(); if (typed.trim()) choose(typed) }}>
          <label>My answer
            <input
              dir="auto" value={answered ? answer : typed} readOnly={answered} autoComplete="off" autoCapitalize="none"
              inputMode={/^\d+$/.test(q.answer) ? 'numeric' : 'text'} onChange={(e) => setTyped(e.target.value)}
            />
          </label>
          {!answered && <button className="button">Check</button>}
        </form>
      )}
      <div aria-live="polite">
        {answered && (
          <p className={right ? 'reply yes' : 'reply'}>
            <strong>{right ? 'Yes, that’s right!' : `Good try. The answer is \u2068${q.answer}\u2069${/[.?!]$/.test(q.answer) ? '' : '.'}`}</strong> <bdi>{q.why}</bdi>
          </p>
        )}
      </div>
      {state === 'failed' && <p className="problem" role="alert">{NOT_SENT}</p>}
      {answered && (
        <div className="turn">
          <span />
          <button ref={nextButton} className="button" disabled={state === 'busy'} onClick={next}>{last ? 'See my stars' : 'Next question'}</button>
        </div>
      )}
    </>
  )
}

function Homework({ task, student, finish }: PartProps) {
  const { data } = useStore()
  const before = resultFor(data, student, task)
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null)
  const [state, setState] = useState<'ready' | 'busy'>('ready')
  const [problem, setProblem] = useState('')
  const url = photo?.url
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setProblem('')
    try {
      const blob = await shrinkPhoto(file)
      setPhoto({ blob, url: URL.createObjectURL(blob) })
    } catch {
      setProblem('That picture would not open. Try taking a new photo.')
    }
  }
  async function send() {
    setState('busy')
    setProblem('')
    await finish({ photo: photo!.blob }).catch(() => { setProblem(NOT_SENT); setState('ready') })
  }

  if (before?.status === 'checked') return <p className="big-text">Your teacher has checked this homework. {before.feedback}</p>
  return (
    <>
      {before?.status === 'redo' && <p className="note"><strong>A note from your teacher</strong>{before.feedback}</p>}
      <p className="big-text" dir="auto">{task.content.instructions}</p>
      <ReadAloud text={task.content.instructions ?? ''} />
      {photo && <img className="photo" src={photo.url} alt="Your homework photo" />}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="turn">
        <label className={photo ? 'button light file' : 'button file'}>
          {photo ? 'Take it again' : 'Take a photo of my work'}
          <input type="file" accept="image/*" onChange={pick} />
        </label>
        {photo && <button className="button" disabled={state === 'busy'} onClick={send}>{state === 'busy' ? 'Handing in…' : 'Hand in'}</button>}
      </div>
    </>
  )
}
