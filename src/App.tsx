import type { ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { isDemo } from './lib/api'
import { resetDemo } from './lib/demoApi'
import { useStore } from './lib/store'
import type { Role } from './lib/types'
import { Home } from './pages/Home'
import { Parent } from './pages/Parent'
import { Picker } from './pages/Picker'
import { Register } from './pages/Register'
import { TaskPage } from './pages/TaskPage'
import { Teacher } from './pages/Teacher'
import { Today } from './pages/Today'

function Only({ role, children }: { role: Role[]; children: ReactNode }) {
  const mine = useStore().role
  return mine && role.includes(mine) ? children : <Navigate to="/" replace />
}

export function App() {
  const { pathname } = useLocation()
  return (
    <>
      {isDemo && (
        <p className="demo-bar">
          Demo with made-up children. {pathname !== '/sign-in' && <Link to="/sign-in">Change screen</Link>}{' '}
          <button className="link" onClick={() => { resetDemo(); location.assign('/') }}>Start demo again</button>
        </p>
      )}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/sign-in" element={<Home signIn />} />
        <Route path="/register" element={<Register />} />
        <Route path="/student" element={<Only role={['family']}><Picker /></Only>} />
        <Route path="/student/:studentId" element={<Only role={['family']}><Today /></Only>} />
        <Route path="/student/:studentId/:taskId" element={<Only role={['family']}><TaskPage /></Only>} />
        <Route path="/parent" element={<Only role={['family']}><Parent /></Only>} />
        <Route path="/teacher/*" element={<Only role={['teacher', 'owner']}><Teacher /></Only>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
