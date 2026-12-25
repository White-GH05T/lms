import { forTeacher } from './classes'
import { DEMO_TEACHER, samplePhotos, seed } from './demoData'
import type { Api, Data, Role } from './types'

// Change the number when the shape of the data changes, so old saved demos are left behind.
const KEY = 'tuition-demo-6'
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

const WHO = `${KEY}-account`
const DOORS: Partial<Record<Role, string>> = { family: 'family', teacher: DEMO_TEACHER, owner: 'owner' }
export function demoSignIn(role: Role, account = DOORS[role]!) {
  sessionStorage.setItem(KEY, role)
  sessionStorage.setItem(WHO, account)
}
const myAccount = (d: Data) => d.accounts.find((a) => a.user_id === sessionStorage.getItem(WHO)) ?? null
export function resetDemo() {
  for (const key of Object.keys(localStorage)) if (key === KEY || key.startsWith('quiz/')) localStorage.removeItem(key)
}

const NEW = { school: null, class_time: null, online: null, details_asked: false }

/** Keeps made-up data in this browser only. Nothing is sent anywhere. */
export const demoApi: Api = {
  // Someone who registers in one tab can be approved in another, the same as on the real site.
  async role() {
    const role = sessionStorage.getItem(KEY) as Role | null
    if (role !== 'waiting') return role
    const d = read()
    const me = myAccount(d)
    if (me?.status !== 'approved') return me?.status ?? 'stopped'
    return d.teachers.some((t) => t.user_id === me.user_id) ? 'teacher' : 'family'
  },
  myAccount: async () => myAccount(read()),
  signIn: async () => {},
  signOut: async () => sessionStorage.removeItem(KEY),
  async register(email, _password, details) {
    const id = crypto.randomUUID()
    change((d) => d.accounts.push({ ...details, user_id: id, email: email.toLowerCase(), status: 'waiting', created_at: new Date().toISOString(), student_ids: [] }))
    demoSignIn('waiting', id)
    return true
  },
  approve: async (id, asTeacher, studentIds, added) =>
    change((d) => {
      const a = d.accounts.find((x) => x.user_id === id)!
      if (asTeacher) d.teachers.push({ user_id: id, name: a.name || 'Teacher', is_owner: false })
      else {
        a.student_ids = [...studentIds]
        if (added) {
          const child = crypto.randomUUID()
          d.students.push({ ...NEW, ...added.student, id: child })
          for (const c of d.classes) if (added.classIds.includes(c.id)) c.student_ids.push(child)
          a.student_ids.push(child)
        }
        if (a.status !== 'approved' && a.whatsapp)
          for (const s of a.student_ids) if (!d.contacts.some((c) => c.student_id === s)) d.contacts.push({ student_id: s, whatsapp: a.whatsapp })
      }
      a.status = 'approved'
    }),
  stopAccount: async (id) => change((d) => { d.accounts.find((a) => a.user_id === id)!.status = 'stopped' }),
  removeAccount: async (id) => change((d) => { d.accounts = d.accounts.filter((a) => a.user_id !== id) }),
  async load() {
    const { photos: _, ...data } = read()
    const role = await demoApi.role()
    const me = myAccount(data)
    if (role === 'owner') return { ...data, me: 'owner' }
    if (role === 'teacher')
      return {
        ...forTeacher(data, me!.user_id),
        me: me!.user_id,
        teachers: data.teachers.filter((t) => t.user_id === me!.user_id),
        contacts: [],
        accounts: [],
        money: { rates: [], fees: [], payments: [] },
      }
    const { students, tasks, results, money } = data
    const family = me?.student_ids ?? []
    const classes = data.classes
      .map((c) => ({ ...c, student_ids: c.student_ids.filter((id) => family.includes(id)) }))
      .filter((c) => c.student_ids.length)
    const fees = money.fees.filter((f) => family.includes(f.student_id))
    return {
      me: null,
      teachers: [],
      contacts: [],
      accounts: [],
      classes,
      meetLinks: data.meetLinks.filter((l) => classes.some((c) => c.id === l.class_id)),
      students: students.filter((s) => family.includes(s.id)),
      tasks: tasks.filter((t) => classes.some((c) => c.id === t.class_id)),
      results: results.filter((r) => family.includes(r.student_id)),
      money: { rates: [], fees, payments: money.payments.filter((p) => fees.some((f) => f.id === p.fee_id)) },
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
  addStudent: async (student, _emails, classIds, whatsapp) =>
    change((d) => {
      const id = crypto.randomUUID()
      d.students.push({ ...NEW, ...student, id })
      for (const c of d.classes) if (classIds.includes(c.id)) c.student_ids.push(id)
      if (whatsapp) d.contacts.push({ student_id: id, whatsapp })
    }),
  saveDetails: async (id, { grade, school, class_time, online }) =>
    change((d) => { Object.assign(d.students.find((s) => s.id === id)!, { grade, school, class_time, online, details_asked: true }) }),
  saveStudent: async (id, student, classIds, whatsapp) =>
    change((d) => {
      Object.assign(d.students.find((s) => s.id === id)!, student)
      for (const c of d.classes) c.student_ids = [...c.student_ids.filter((x) => x !== id), ...(classIds.includes(c.id) ? [id] : [])]
      d.contacts = d.contacts.filter((c) => c.student_id !== id)
      if (whatsapp) d.contacts.push({ student_id: id, whatsapp })
    }),
  removeStudent: async (id) =>
    change((d) => {
      const fees = d.money.fees.filter((f) => f.student_id === id).map((f) => f.id)
      d.students = d.students.filter((s) => s.id !== id)
      d.results = d.results.filter((r) => r.student_id !== id)
      d.contacts = d.contacts.filter((c) => c.student_id !== id)
      for (const a of d.accounts) a.student_ids = a.student_ids.filter((x) => x !== id)
      for (const c of d.classes) c.student_ids = c.student_ids.filter((x) => x !== id)
      d.money = {
        rates: d.money.rates.filter((r) => r.student_id !== id),
        fees: d.money.fees.filter((f) => f.student_id !== id),
        payments: d.money.payments.filter((p) => !fees.includes(p.fee_id)),
      }
    }),
  removeTask: async (id) =>
    change((d) => {
      d.tasks = d.tasks.filter((t) => t.id !== id)
      d.results = d.results.filter((r) => r.task_id !== id)
    }),
  removeClass: async (id) =>
    change((d) => {
      const tasks = d.tasks.filter((t) => t.class_id === id).map((t) => t.id)
      d.classes = d.classes.filter((c) => c.id !== id)
      d.meetLinks = d.meetLinks.filter((l) => l.class_id !== id)
      d.tasks = d.tasks.filter((t) => t.class_id !== id)
      d.results = d.results.filter((r) => !tasks.includes(r.task_id))
    }),
  saveClass: async (c) => change((d) => { d.classes = [...d.classes.filter((x) => x.id !== c.id), c] }),
  meetLinks: async () => (await demoApi.load()).meetLinks,
  setMeetLink: async (class_id, url) =>
    change((d) => {
      d.meetLinks = d.meetLinks.filter((l) => l.class_id !== class_id)
      if (url) d.meetLinks.push({ class_id, url })
    }),
  removeTeacher: async (id) => change((d) => { d.teachers = d.teachers.filter((t) => t.user_id !== id) }),
  setRates: async (rates) =>
    change((d) => {
      d.money.rates = [...d.money.rates.filter((r) => !rates.some((x) => x.student_id === r.student_id)), ...rates]
    }),
  addFees: async (fees) =>
    change((d) => {
      for (const fee of fees)
        if (!d.money.fees.some((f) => f.student_id === fee.student_id && f.month === fee.month))
          d.money.fees.push({ ...fee, id: crypto.randomUUID() })
    }),
  changeFee: async (id, amount) => change((d) => { d.money.fees.find((f) => f.id === id)!.amount = amount }),
  addPayment: async (payment) => change((d) => d.money.payments.push({ ...payment, id: crypto.randomUUID() })),
  removePayment: async (id) => change((d) => { d.money.payments = d.money.payments.filter((p) => p.id !== id) }),
}
