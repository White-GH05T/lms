import { addDays } from './dates'
import { dueDay, moveMonth, thisMonth } from './fees'
import type { Account, Class, Contact, Data, FeeData, MeetLink, Result, Student, Task, Teacher } from './types'

// Everything here is made up.

/** The two children the demo parent can see. */
export const DEMO_FAMILY = ['maya', 'daniel']
/** The teacher behind the demo's Teacher door. */
export const DEMO_TEACHER = 'priya'

const teachers: Teacher[] = [
  { user_id: 'owner', name: 'Owner', is_owner: true },
  { user_id: DEMO_TEACHER, name: 'Priya', is_owner: false },
]

const classes: Class[] = [
  { id: 'maths2', name: 'Maths and Science, grade 2', teacher_id: 'owner', student_ids: ['maya', 'amina', 'leo'] },
  { id: 'maths4', name: 'Maths and Science, grade 4', teacher_id: 'owner', student_ids: ['daniel', 'sara', 'rohan'] },
  { id: 'tamil', name: 'Tamil and Social Science', teacher_id: 'owner', student_ids: ['maya', 'daniel', 'amina'] },
  { id: 'english2', name: 'English, grade 2', teacher_id: DEMO_TEACHER, student_ids: ['maya', 'amina', 'leo'] },
  { id: 'english4', name: 'English, grade 4', teacher_id: DEMO_TEACHER, student_ids: ['daniel', 'sara'] },
]

// A stand-in, not a real meeting.
const meetLinks: MeetLink[] = ['maths2', 'english2', 'english4'].map((class_id) => ({ class_id, url: 'https://meet.google.com/xxx-xxxx-xxx' }))

const asked = { school: null, class_time: null, online: null, details_asked: true }
const students: Student[] = [
  { id: 'maya', first_name: 'Maya', grade: 2, avatar: '🐢', ...asked, school: 'Green Park School', class_time: 'Evening', online: true },
  { id: 'daniel', first_name: 'Daniel', grade: 4, avatar: '🦊', ...asked },
  { id: 'amina', first_name: 'Amina', grade: 2, avatar: '🐬', ...asked },
  { id: 'leo', first_name: 'Leo', grade: 2, avatar: '🐘', ...asked },
  { id: 'sara', first_name: 'Sara', grade: 4, avatar: '🦉', ...asked },
  { id: 'rohan', first_name: 'Rohan', grade: 4, avatar: '🐯', ...asked },
]

// No real Indian mobile number starts with 0, so these reach nobody.
const contacts: Contact[] = [
  { student_id: 'maya', whatsapp: '910000000001' },
  { student_id: 'daniel', whatsapp: '910000000001' },
  { student_id: 'sara', whatsapp: '910000000002' },
]

const person = { wants: 'family', name: '', child_name: null, whatsapp: null, status: 'approved', student_ids: [] } as const
const accounts: Account[] = [
  { ...person, user_id: 'owner', email: 'owner@example.com', wants: 'teacher', name: 'Owner', created_at: '2026-01-01T09:00:00Z', student_ids: [] },
  { ...person, user_id: DEMO_TEACHER, email: 'priya@example.com', wants: 'teacher', name: 'Priya', created_at: '2026-01-02T09:00:00Z', student_ids: [] },
  { ...person, user_id: 'family', email: 'family@example.com', name: 'Anita', created_at: '2026-01-03T09:00:00Z', student_ids: [...DEMO_FAMILY] },
  { ...person, user_id: 'new1', email: 'kavin.parent@example.com', child_name: 'Kavin', whatsapp: '910000000003', status: 'waiting', created_at: '2026-12-01T09:00:00Z', student_ids: [] },
  { ...person, user_id: 'new2', email: 'sara.parent@example.com', child_name: 'Sara', whatsapp: '910000000002', status: 'waiting', created_at: '2026-12-02T09:00:00Z', student_ids: [] },
]

const tasks: Task[] = [
  {
    id: 't1', kind: 'lesson', class_id: 'maths2', subject: 'Maths', topic: 'Adding', title: 'Adding by making ten', due_on: addDays(0),
    content: {
      steps: [
        'Let’s add 8 and 5. Eight is very close to ten!',
        'Take 2 from the 5 and give it to the 8. Now you have 10, and there are 3 left over.',
        '10 and 3 make 13. So 8 + 5 = 13.',
        'Your turn. Use your fingers or some buttons to try 9 + 4. Who needs one more to make ten?',
      ],
    },
  },
  {
    id: 't2', kind: 'quiz', class_id: 'maths2', subject: 'Maths', topic: 'Adding', title: 'Make ten quiz', due_on: addDays(0),
    content: {
      questions: [
        { prompt: 'What is 8 + 2?', options: ['9', '10', '12'], answer: '10', why: '8 needs 2 more to make ten.' },
        { prompt: 'What is 9 + 4?', options: ['12', '13', '14'], answer: '13', why: 'Give 1 to the 9 to make 10. Then add the 3 that is left.' },
        { prompt: 'What is 7 + 5?', answer: '12', why: 'Give 3 to the 7 to make 10. Then add the 2 that is left.' },
        { prompt: 'Which one makes ten?', options: ['6 + 3', '5 + 4', '6 + 4'], answer: '6 + 4', why: '6 needs 4 more to make ten.' },
      ],
    },
  },
  {
    id: 't3', kind: 'homework', class_id: 'english2', subject: 'English', topic: 'Writing', title: 'Three sentences about my pet', due_on: addDays(1),
    content: { instructions: 'Write three sentences about a pet you have, or a pet you would like. Start each one with a capital letter and end it with a full stop.' },
  },
  {
    id: 't4', kind: 'quiz', class_id: 'english2', subject: 'English', topic: 'Spelling', title: 'Animal spellings', due_on: addDays(-3),
    content: { questions: [
      { prompt: 'Which spelling is right?', options: ['rabit', 'rabbit', 'rabbitt'], answer: 'rabbit' },
      { prompt: 'Which spelling is right?', options: ['mouse', 'mowse', 'mous'], answer: 'mouse' },
    ] },
  },
  {
    id: 't5', kind: 'homework', class_id: 'maths2', subject: 'Maths', topic: 'Shapes', title: 'Draw and name four shapes', due_on: addDays(-2),
    content: { instructions: 'Draw four different shapes and write the name under each one.' },
  },
  {
    id: 't6', kind: 'lesson', class_id: 'maths2', subject: 'Science', topic: 'Plants', title: 'What plants need to grow', due_on: addDays(2),
    content: { steps: [
      'A plant is alive, just like you. It needs some things to grow.',
      'It needs water. The roots drink it from the soil.',
      'It needs light. The leaves use light to make food.',
      'It needs air too. Find a plant near you. Can it get water, light and air?',
    ] },
  },
  {
    id: 't7', kind: 'quiz', class_id: 'maths4', subject: 'Maths', topic: 'Fractions', title: 'Equal fractions', due_on: addDays(-4),
    content: { questions: [
      { prompt: 'Which is the same as 1/2?', options: ['2/4', '1/4', '2/3'], answer: '2/4' },
      { prompt: 'Which is the same as 1/3?', options: ['2/3', '2/6', '3/6'], answer: '2/6' },
    ] },
  },
  {
    id: 't8', kind: 'quiz', class_id: 'maths4', subject: 'Maths', topic: 'Fractions', title: 'Comparing fractions', due_on: addDays(0),
    content: { questions: [
      { prompt: 'Which is bigger?', options: ['1/2', '1/4'], answer: '1/2', why: 'Cutting into fewer pieces makes each piece bigger.' },
      { prompt: 'Which is bigger?', options: ['2/5', '4/5'], answer: '4/5', why: 'The pieces are the same size, so more pieces is bigger.' },
      { prompt: 'How many quarters make one whole?', answer: '4', why: 'A quarter is one of four equal pieces.' },
    ] },
  },
  {
    id: 't9', kind: 'homework', class_id: 'english4', subject: 'English', topic: 'Writing', title: 'A letter to a friend', due_on: addDays(-1),
    content: { instructions: 'Write a short letter to a friend about your last holiday. Remember the date, the greeting and the ending.' },
  },
  {
    id: 't10', kind: 'quiz', class_id: 'maths4', subject: 'Science', topic: 'Water cycle', title: 'Where does rain come from?', due_on: addDays(-5),
    content: { questions: [
      { prompt: 'What makes sea water rise into the air?', options: ['Heat from the sun', 'Fish', 'The moon'], answer: 'Heat from the sun' },
      { prompt: 'What are clouds made of?', options: ['Smoke', 'Tiny drops of water', 'Cotton'], answer: 'Tiny drops of water' },
    ] },
  },
  {
    id: 't11', kind: 'lesson', class_id: 'tamil', subject: 'Tamil', topic: 'Letters', title: 'உயிர் எழுத்துகள்', due_on: addDays(1),
    content: { steps: ['அ - அம்மா (mother)', 'ஆ - ஆடு (goat)', 'இ - இலை (leaf)'] },
  },
  {
    id: 't12', kind: 'quiz', class_id: 'tamil', subject: 'Social Science', topic: 'Maps', title: 'Finding your way', due_on: addDays(3),
    content: { questions: [
      { prompt: 'Where does the sun rise?', options: ['East', 'West', 'North'], answer: 'East' },
      { prompt: 'What shows you where places are?', options: ['A map', 'A clock', 'A ruler'], answer: 'A map' },
    ] },
  },
]

let n = 0
const result = (student_id: string, task_id: string, daysAgo: number, rest: Partial<Result>): Result => ({
  id: `r${++n}`, student_id, task_id, status: 'done', score: null, total: null, stars: null, feedback: null,
  submitted_at: new Date(Date.now() - daysAgo * 86_400_000).toISOString(), ...rest,
})

const results: Result[] = [
  result('maya', 't4', 3, { score: 2, total: 2 }),
  result('maya', 't5', 2, { status: 'checked', stars: 3, feedback: 'Lovely neat drawing, Maya!' }),
  result('amina', 't4', 3, { score: 2, total: 2 }),
  result('amina', 't5', 2, { status: 'submitted' }),
  result('amina', 't1', 0, {}),
  result('leo', 't4', 2, { score: 1, total: 2 }),
  result('daniel', 't7', 4, { score: 1, total: 2 }),
  result('daniel', 't10', 5, { score: 2, total: 2 }),
  result('daniel', 't9', 1, { status: 'redo', feedback: 'Good story! Please add the date and a greeting at the top.' }),
  result('sara', 't7', 4, { score: 2, total: 2 }),
  result('sara', 't9', 1, { status: 'submitted' }),
  result('sara', 't10', 5, { score: 2, total: 2 }),
  result('rohan', 't7', 3, { score: 0, total: 2 }),
  result('rohan', 't10', 4, { score: 1, total: 2 }),
]

const now = thisMonth()
const before = moveMonth(now, -1)
const fee = (id: string, month: string, amount: number) => ({ id: `${id}-${month}`, student_id: id, month, amount, due_on: dueDay(month) })
const paid = (id: string, month: string, amount: number, method: 'Cash' | 'UPI' | 'Bank transfer') =>
  ({ id: `p-${id}-${month}`, fee_id: `${id}-${month}`, amount, paid_on: `${month}-05`, method })
const RATES: Record<string, number> = { maya: 1200, daniel: 1500, amina: 1200, leo: 1200, sara: 1500, rohan: 1500 }

const money: FeeData = {
  rates: Object.entries(RATES).map(([student_id, amount]) => ({ student_id, amount })),
  fees: Object.entries(RATES).flatMap(([id, amount]) => [fee(id, before, amount), fee(id, now, amount)]),
  payments: [
    ...Object.entries(RATES).filter(([id]) => id !== 'rohan').map(([id, amount]) => paid(id, before, amount, 'Cash')),
    paid('maya', now, 1200, 'UPI'), paid('daniel', now, 500, 'Cash'), paid('sara', now, 1500, 'Bank transfer'),
  ],
}

export const seed = (): Data => structuredClone({ me: null, teachers, classes, meetLinks, students, tasks, results, contacts, accounts, money })

const sheet = (body: string) =>
  'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420"><rect width="600" height="420" fill="#fff"/>${Array.from({ length: 9 }, (_, i) => `<path d="M0 ${50 + i * 42}H600" stroke="#b9d3ea"/>`).join('')}<path d="M60 0V420" stroke="#e79aa4"/><g font-family="Andika, cursive" font-size="26" fill="none" stroke="#3b4a86" stroke-width="3">${body}</g></svg>`,
  )
const word = (x: number, y: number, t: string) => `<text x="${x}" y="${y}" fill="#3b4a86" stroke="none">${t}</text>`

/** Pretend homework photos for the demo. */
export const samplePhotos: Record<string, string> = {
  'amina/t5': sheet(
    `<circle cx="150" cy="110" r="48"/><path d="M290 62h100v94H290zM470 156l52-96 54 96zM95 250h130v70H95z"/>` +
      word(115, 212, 'circle') + word(300, 212, 'square') + word(482, 212, 'triangle') + word(105, 380, 'rectangle'),
  ),
  'sara/t9': sheet(
    ['Monday', 'Dear Amina,', 'We went to the sea. I found six', 'shells and one was pink. Next time', 'you should come too!', 'From your friend, Sara']
      .map((t, i) => word(80, 84 + i * 42, t)).join(''),
  ),
}
