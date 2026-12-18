import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { isDemo } from '../lib/api'
import { useStore } from '../lib/store'
import type { Student } from '../lib/types'

const KEY = 'open-student'
export const isOpen = (studentId: string) => sessionStorage.getItem(KEY) === studentId

export function Picker() {
  const { students } = useStore().data
  const [chosen, setChosen] = useState<Student | null>(null)

  if (chosen) return <Pin student={chosen} onBack={() => setChosen(null)} />
  return (
    <main className="page home sky">
      <h1>Who are you?</h1>
      {students.length === 0 && <p>No children are linked to this account yet. Ask your teacher to add your email.</p>}
      <div className="faces">
        {students.map((s) => (
          <button key={s.id} className="face" onClick={() => setChosen(s)}>
            <span className="avatar" aria-hidden="true">{s.avatar}</span>
            {s.first_name}
          </button>
        ))}
      </div>
      <Link to="/">Go back</Link>
    </main>
  )
}

function Pin({ student, onBack }: { student: Student; onBack: () => void }) {
  const navigate = useNavigate()
  const [pin, setPin] = useState('')
  const [wrong, setWrong] = useState(false)

  function press(digit: string) {
    const next = pin + digit
    setWrong(false)
    if (next.length < 4) return setPin(next)
    if (next === student.pin) {
      sessionStorage.setItem(KEY, student.id)
      navigate(`/student/${student.id}`)
    } else {
      setPin('')
      setWrong(true)
    }
  }

  return (
    <main
      className="page home sky"
      onKeyDown={(e) => {
        if (/^\d$/.test(e.key)) press(e.key)
        if (e.key === 'Backspace') setPin(pin.slice(0, -1))
      }}
    >
      <span className="avatar big" aria-hidden="true">{student.avatar}</span>
      <h1>Hello {student.first_name}!</h1>
      <p className="lead" role="status">
        {wrong ? 'Not quite. Try your secret number again.' : 'Tap your secret number.'}
        {isDemo && ' (In this demo it is 1234.)'}
      </p>
      <div className="dots" role="img" aria-label={`${pin.length} of 4 numbers entered`}>
        {[0, 1, 2, 3].map((i) => <span key={i} className={i < pin.length ? 'dot full' : 'dot'} />)}
      </div>
      <div className="keypad">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
          <button key={d} autoFocus={d === 1} onClick={() => press(String(d))}>{d}</button>
        ))}
        <button className="word" onClick={onBack}>Back</button>
        <button onClick={() => press('0')}>0</button>
        <button className="word" onClick={() => { setPin(pin.slice(0, -1)); setWrong(false) }}>Undo</button>
      </div>
    </main>
  )
}
