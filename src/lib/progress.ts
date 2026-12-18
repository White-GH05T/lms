import { TUITION_NAME } from '../config'
import { classesOf } from './classes'
import { isLate } from './dates'
import type { Data, Result, Student, Task } from './types'

export const resultFor = (data: Data, student: Student, task: Task) =>
  data.results.find((r) => r.task_id === task.id && r.student_id === student.id)

/** Work still to do, soonest first. Homework sent back by the teacher counts. */
export function toDo(data: Data, student: Student) {
  const classes = classesOf(data, student)
  return data.tasks
    .filter((t) => classes.some((c) => c.id === t.class_id))
    .filter((t) => {
      const r = resultFor(data, student, t)
      return !r || r.status === 'redo'
    })
    .sort((a, b) => a.due_on.localeCompare(b.due_on))
}

export interface Finished { task: Task; result: Result }

/** Finished work, newest first. */
export function finished(data: Data, student: Student): Finished[] {
  return data.results
    .filter((r) => r.student_id === student.id && r.status !== 'redo')
    .map((result) => ({ result, task: data.tasks.find((t) => t.id === result.task_id)! }))
    .filter((f) => f.task)
    .sort((a, b) => b.result.submitted_at.localeCompare(a.result.submitted_at))
}

/** 1 to 3 stars, or 0 while homework waits to be checked. */
export function starsFor(task: Task, result: Pick<Result, 'score' | 'total' | 'stars'>) {
  if (task.kind === 'lesson') return 1
  if (task.kind === 'homework') return result.stars ?? 0
  const part = (result.score ?? 0) / (result.total || 1)
  return part >= 0.9 ? 3 : part >= 0.6 ? 2 : 1
}

export interface TopicScore { subject: string; topic: string; percent: number }

/** Quiz marks added up for each topic. */
export function topicScores(data: Data, student: Student): TopicScore[] {
  const sums = new Map<string, { subject: string; topic: string; score: number; total: number }>()
  for (const { task, result } of finished(data, student)) {
    if (!result.total) continue
    const key = `${task.subject}/${task.topic}`
    const sum = sums.get(key) ?? { subject: task.subject, topic: task.topic, score: 0, total: 0 }
    sum.score += result.score ?? 0
    sum.total += result.total
    sums.set(key, sum)
  }
  return [...sums.values()]
    .map((s) => ({ subject: s.subject, topic: s.topic, percent: Math.round((s.score / s.total) * 100) }))
    .sort((a, b) => a.percent - b.percent)
}

export const goingWell = (t: TopicScore) => t.percent >= 80
export const needsPractice = (t: TopicScore) => t.percent < 60
export const lateWork = (data: Data, student: Student) => toDo(data, student).filter((t) => isLate(t.due_on))

const topics = (list: TopicScore[]) => list.map((t) => `${t.topic} (${t.subject})`).join(', ')

/** A message the teacher can paste into WhatsApp. */
export function weeklyMessage(data: Data, student: Student) {
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString()
  const done = finished(data, student).filter((f) => f.result.submitted_at > weekAgo)
  const scores = topicScores(data, student)
  const well = scores.filter(goingWell)
  const practice = scores.filter(needsPractice)
  const left = toDo(data, student)
  return [
    `Hello! Here is ${student.first_name}'s week at ${TUITION_NAME}.`,
    done.length ? `Finished: ${done.map((f) => f.task.title).join(', ')}.` : 'No work was finished this week.',
    well.length && `Going well: ${topics(well)}.`,
    practice.length && `Needs practice: ${topics(practice)}.`,
    left.length && `Still to do: ${left.map((t) => t.title).join(', ')}.`,
  ].filter(Boolean).join('\n')
}
