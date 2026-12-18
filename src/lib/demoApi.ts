import { DEMO_FAMILY, samplePhotos, seed } from './demoData'
import type { Api, Data, Role } from './types'

const KEY = 'tuition-demo'
type Saved = Data & { photos: Record<string, string> }

function read(): Saved {
  const saved = localStorage.getItem(KEY)
  return saved ? JSON.parse(saved) : { ...seed(), photos: samplePhotos }
}
function change(edit: (d: Saved) => void) {
  const d = read()
  edit(d)
  localStorage.setItem(KEY, JSON.stringify(d))
}
const toDataUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(b)
  })

export const demoSignIn = (role: Role) => sessionStorage.setItem(KEY, role)
export function resetDemo() {
  for (const key of Object.keys(localStorage)) if (key === KEY || key.startsWith('quiz/')) localStorage.removeItem(key)
}

/** Keeps made-up data in this browser only. Nothing is sent anywhere. */
export const demoApi: Api = {
  role: async () => sessionStorage.getItem(KEY) as Role | null,
  signIn: async () => {},
  signOut: async () => sessionStorage.removeItem(KEY),
  async load() {
    const { students, tasks, results } = read()
    if (sessionStorage.getItem(KEY) === 'teacher') return { students, tasks, results }
    return {
      students: students.filter((s) => DEMO_FAMILY.includes(s.id)),
      tasks,
      results: results.filter((r) => DEMO_FAMILY.includes(r.student_id)),
    }
  },
  async handIn({ task, student, score, total, photo }) {
    const photoData = photo && (await toDataUrl(photo))
    change((d) => {
      d.results = d.results.filter((r) => !(r.task_id === task.id && r.student_id === student.id))
      d.results.push({
        id: crypto.randomUUID(), task_id: task.id, student_id: student.id,
        status: task.kind === 'homework' ? 'submitted' : 'done',
        score: score ?? null, total: total ?? null, stars: null, feedback: null,
        submitted_at: new Date().toISOString(),
      })
      if (photoData) d.photos[`${student.id}/${task.id}`] = photoData
    })
  },
  photoUrl: async (r) => read().photos[`${r.student_id}/${r.task_id}`] ?? null,
  mark: async (id, mark) => change((d) => Object.assign(d.results.find((r) => r.id === id)!, mark)),
  addTask: async (task) => change((d) => d.tasks.push({ ...task, id: crypto.randomUUID() })),
  addStudent: async (student) => change((d) => d.students.push({ ...student, id: crypto.randomUUID() })),
}
