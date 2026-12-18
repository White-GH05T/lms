import type { Class, Data, Student, Task, Teacher } from './types'

export const classesOf = (data: Data, student: Student) => data.classes.filter((c) => c.student_ids.includes(student.id))
export const classFor = (data: Data, task: Task) => data.classes.find((c) => c.id === task.class_id)
export const byName = <T extends { name: string }>(list: T[]) => [...list].sort((a, b) => a.name.localeCompare(b.name))

/** Only the owner ever sees other teachers, so the owner's own row reads "You". */
export const teacherName = (t?: Teacher) => (!t ? '' : t.is_owner ? 'You' : t.name)
export const classLabel = (data: Data, c: Class) => {
  const teacher = data.teachers.find((t) => t.user_id === c.teacher_id)
  return teacher && !teacher.is_owner && data.teachers.length > 1 ? `${c.name} (${teacher.name})` : c.name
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
