import type { Class, Data, Student, Task, Teacher } from './types'

export const classesOf = (data: Data, student: Student) => data.classes.filter((c) => c.student_ids.includes(student.id))
export const classFor = (data: Data, task: Task) => data.classes.find((c) => c.id === task.class_id)
export const byName = <T extends { name: string }>(list: T[]) => [...list].sort((a, b) => a.name.localeCompare(b.name))
/** Children without a grade yet come first. */
export const byGrade = (list: Student[]) =>
  [...list].sort((a, b) => (a.grade ?? 0) - (b.grade ?? 0) || a.first_name.localeCompare(b.first_name))
export const nameAndGrade = (s: Student) => (s.grade ? `${s.first_name}, grade ${s.grade}` : s.first_name)

export const teacherName = (data: Data, t?: Teacher) => (!t ? '' : t.user_id === data.me ? 'You' : t.name)
export const classLabel = (data: Data, c: Class) => {
  const teacher = data.teachers.find((t) => t.user_id === c.teacher_id)
  return teacher && teacher.user_id !== data.me ? `${c.name} (${teacher.name})` : c.name
}

/** One teacher's classes, with only the students, tasks and results that belong to them. */
export function forTeacher(data: Data, teacherId: string): Data {
  const classes = data.classes.filter((c) => c.teacher_id === teacherId)
  const students = new Set(classes.flatMap((c) => c.student_ids))
  const tasks = data.tasks.filter((t) => classes.some((c) => c.id === t.class_id))
  const taskIds = new Set(tasks.map((t) => t.id))
  return {
    ...data, classes, tasks,
    students: data.students.filter((s) => students.has(s.id)),
    results: data.results.filter((r) => taskIds.has(r.task_id)),
  }
}
