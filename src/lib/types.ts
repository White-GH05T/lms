// These match the tables in supabase/schema.sql.

export const SUBJECTS = ['Maths', 'English', 'Science'] as const
export type Subject = (typeof SUBJECTS)[number]
export type Kind = 'lesson' | 'quiz' | 'homework'

export interface Student {
  id: string
  first_name: string
  grade: number
  avatar: string
  pin: string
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
  grade: number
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

export type Role = 'family' | 'teacher'

export interface Data {
  students: Student[]
  tasks: Task[]
  results: Result[]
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
  addStudent(student: Omit<Student, 'id'>, parentEmails: string[]): Promise<void>
}
