// These match the tables in supabase/.

export const SUBJECTS = ['Maths', 'English', 'Tamil', 'Arabic', 'Science', 'Social Science'] as const
export type Subject = (typeof SUBJECTS)[number]
/** The subject's name in styles.css, for example social-science. */
export const subjectClass = (subject: string) => subject.toLowerCase().replace(' ', '-')
export type Kind = 'lesson' | 'quiz' | 'homework'

export interface Student {
  id: string
  first_name: string
  avatar: string
  /** Empty until the parent or the owner fills it in. */
  grade: number | null
  school: string | null
  class_time: string | null
  /** Whether the parent accepts online classes. Null means not answered. */
  online: boolean | null
  /** False until the parent has saved or skipped the details form. */
  details_asked: boolean
}

/** Choices for class_time. */
export const TIMES = ['Morning', 'Afternoon', 'Evening', 'Any time']

/** What the owner fills in for a new student. */
export type NewStudent = Pick<Student, 'first_name' | 'avatar' | 'grade'>
/** What the parent can fill in, or skip. */
export type ChildDetails = Pick<Student, 'grade' | 'school' | 'class_time' | 'online'>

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

/** Waiting and stopped accounts can sign in but see nothing. */
export type Role = 'family' | 'teacher' | 'owner' | 'waiting' | 'stopped'

/** What someone typed when they registered. Nobody has checked it. */
export interface Registration {
  wants: 'family' | 'teacher'
  name: string
  child_name: string | null
  whatsapp: string | null
}

export interface Account extends Registration {
  user_id: string
  email: string
  status: 'waiting' | 'approved' | 'stopped'
  created_at: string
  /** The children this account is linked to. */
  student_ids: string[]
}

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
  /** Everyone who can sign in, for owners. Only their own account for someone who is waiting. */
  accounts: Account[]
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
  /** The signed-in person's own account. */
  myAccount(): Promise<Account | null>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  /** False when they must first open a link in their email. */
  register(email: string, password: string, details: Registration): Promise<boolean>
  /** Approves an account, or changes which children an approved one sees. */
  approve(userId: string, asTeacher: boolean, studentIds: string[], added: { student: NewStudent; classIds: string[] } | null): Promise<void>
  stopAccount(userId: string): Promise<void>
  /** Deletes the sign-in. Students and their work stay. */
  removeAccount(userId: string): Promise<void>
  load(): Promise<Data>
  handIn(work: HandIn): Promise<void>
  photoUrl(result: Result): Promise<string | null>
  mark(resultId: string, mark: Mark): Promise<void>
  addTask(task: Omit<Task, 'id'>): Promise<void>
  /** Also deletes the work and photos handed in for it. */
  removeTask(taskId: string): Promise<void>
  addStudent(student: NewStudent, parentEmails: string[], classIds: string[], whatsapp: string | null): Promise<void>
  /** For parents, about their own child. Also marks the form as seen. */
  saveDetails(studentId: string, details: ChildDetails): Promise<void>
  /** For owners. Puts the student in exactly these classes. Null removes the WhatsApp number. */
  saveStudent(studentId: string, student: NewStudent & ChildDetails, classIds: string[], whatsapp: string | null): Promise<void>
  /** Also deletes their work, photos, fees and payments. */
  removeStudent(studentId: string): Promise<void>
  saveClass(c: Class): Promise<void>
  /** Also deletes the class's tasks, and the work and photos handed in for them. */
  removeClass(classId: string): Promise<void>
  /** Only the links, so that checking for a new one stays small. */
  meetLinks(): Promise<MeetLink[]>
  /** Null removes the link. */
  setMeetLink(classId: string, url: string | null): Promise<void>
  removeTeacher(userId: string): Promise<void>
  setRates(rates: FeeRate[]): Promise<void>
  addFees(fees: Omit<Fee, 'id'>[]): Promise<void>
  changeFee(feeId: string, amount: number): Promise<void>
  addPayment(payment: Omit<Payment, 'id'>): Promise<void>
  removePayment(paymentId: string): Promise<void>
}
