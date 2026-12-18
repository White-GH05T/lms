// These match the tables in supabase/.

export const SUBJECTS = ['Maths', 'English', 'Tamil', 'Science', 'Social Science'] as const
export type Subject = (typeof SUBJECTS)[number]
/** The subject's name in styles.css, for example social-science. */
export const subjectClass = (subject: string) => subject.toLowerCase().replace(' ', '-')
export type Kind = 'lesson' | 'quiz' | 'homework'

export interface Student {
  id: string
  first_name: string
  grade: number
  avatar: string
  pin: string
}

export interface Contact {
  student_id: string
  /** A parent's number: country code first, digits only. */
  whatsapp: string
}

export interface Teacher {
  user_id: string
  name: string
  /** An owner sees the whole tuition. Other teachers see only their own classes. */
  is_owner: boolean
}

export interface Class {
  id: string
  name: string
  teacher_id: string
  student_ids: string[]
}

export interface MeetLink {
  class_id: string
  url: string
}

export interface Question {
  prompt: string
  /** Leave out for a question the child types the answer to. */
  options?: string[]
  answer: string
  why?: string
}

export interface TaskContent {
  steps?: string[]
  video?: string
  questions?: Question[]
  instructions?: string
}

export interface Task {
  id: string
  kind: Kind
  class_id: string
  subject: Subject
  topic: string
  title: string
  due_on: string
  content: TaskContent
}

export interface Result {
  id: string
  task_id: string
  student_id: string
  status: 'done' | 'submitted' | 'checked' | 'redo'
  score: number | null
  total: number | null
  stars: number | null
  feedback: string | null
  submitted_at: string
}

export type Role = 'family' | 'teacher' | 'owner'

export interface FeeRate {
  student_id: string
  amount: number
}

export interface Fee {
  id: string
  student_id: string
  /** YYYY-MM */
  month: string
  amount: number
  due_on: string
}

export const METHODS = ['Cash', 'UPI', 'Bank transfer', 'Other'] as const

export interface Payment {
  id: string
  fee_id: string
  amount: number
  paid_on: string
  method: (typeof METHODS)[number]
}

export interface FeeData {
  rates: FeeRate[]
  fees: Fee[]
  payments: Payment[]
}

export interface Data {
  /** The signed-in teacher's own id. */
  me: string | null
  teachers: Teacher[]
  classes: Class[]
  /** Where each class meets online. Classes without a link are left out. */
  meetLinks: MeetLink[]
  students: Student[]
  tasks: Task[]
  results: Result[]
  /** Empty for everyone who is not an owner. */
  contacts: Contact[]
  /** Empty for teachers who are not the owner. */
  money: FeeData
}

export interface HandIn {
  task: Task
  student: Student
  score?: number
  total?: number
  photo?: Blob
}

export interface Mark {
  status: 'checked' | 'redo'
  stars: number | null
  feedback: string | null
}

export interface Api {
  role(): Promise<Role | null>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  load(): Promise<Data>
  handIn(work: HandIn): Promise<void>
  photoUrl(result: Result): Promise<string | null>
  mark(resultId: string, mark: Mark): Promise<void>
  addTask(task: Omit<Task, 'id'>): Promise<void>
  /** Also deletes the work and photos handed in for it. */
  removeTask(taskId: string): Promise<void>
  addStudent(student: Omit<Student, 'id'>, parentEmails: string[], classIds: string[], whatsapp: string | null): Promise<void>
  /** Null removes the number. */
  setWhatsapp(studentId: string, whatsapp: string | null): Promise<void>
  /** Also deletes their work, photos, fees and payments. */
  removeStudent(studentId: string): Promise<void>
  saveClass(c: Class): Promise<void>
  /** Also deletes the class's tasks, and the work and photos handed in for them. */
  removeClass(classId: string): Promise<void>
  /** Null removes the link. */
  setMeetLink(classId: string, url: string | null): Promise<void>
  /** False when nobody can sign in with that email yet. */
  addTeacher(name: string, email: string): Promise<boolean>
  removeTeacher(userId: string): Promise<void>
  setRates(rates: FeeRate[]): Promise<void>
  addFees(fees: Omit<Fee, 'id'>[]): Promise<void>
  changeFee(feeId: string, amount: number): Promise<void>
  addPayment(payment: Omit<Payment, 'id'>): Promise<void>
  removePayment(paymentId: string): Promise<void>
}
