import { Link, Navigate } from 'react-router-dom'
import { SignOut } from '../components'
import { useStore } from '../lib/store'

/** Only families with two or more children stop here. */
export function Picker() {
  const { students } = useStore().data
  if (students.length === 1) return <Navigate to={`/student/${students[0].id}`} replace />
  return (
    <main className="page home sky">
      <h1>{students.length ? 'Who are you?' : 'No children linked yet'}</h1>
      {students.length === 0 && <p>Ask your teacher to link your child to this account.</p>}
      <div className="faces">
        {students.map((s) => (
          <Link key={s.id} className="face" to={`/student/${s.id}`}>
            <span className="avatar" aria-hidden="true">{s.avatar}</span>
            {s.first_name}
          </Link>
        ))}
      </div>
      {students.length === 0 && <SignOut />}
    </main>
  )
}
