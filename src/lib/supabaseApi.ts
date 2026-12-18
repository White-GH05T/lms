import { createClient } from '@supabase/supabase-js'
import type { Api, Fee, FeeData, FeeRate, Payment, Result, Student, Task } from './types'

const PAGE = 1000 // Supabase returns at most this many rows per request.

export function createSupabaseApi(url: string, key: string): Api {
  const db = createClient(url, key)

  async function all<T>(table: string, key = 'id'): Promise<T[]> {
    const rows: T[] = []
    for (;;) {
      const { data, error } = await db.from(table).select('*').order(key).range(rows.length, rows.length + PAGE - 1)
      if (error) throw error
      rows.push(...(data as T[]))
      if (data.length < PAGE) return rows
    }
  }

  async function money(): Promise<FeeData | null> {
    try {
      const [rates, fees, payments] = await Promise.all([
        all<FeeRate>('fee_rates', 'student_id'),
        all<Fee>('fees'),
        all<Payment>('payments'),
      ])
      return { rates, fees, payments }
    } catch (e) {
      // The fee tables don't exist yet. Everything else should still work.
      if ((e as { code?: string }).code === 'PGRST205') return null
      throw e
    }
  }

  return {
    async role() {
      const { data } = await db.auth.getSession()
      if (!data.session) return null
      const { data: rows, error } = await db.from('teachers').select('user_id')
      if (error) throw error
      return rows.length ? 'teacher' : 'family'
    },
    async signIn(email, password) {
      const { error } = await db.auth.signInWithPassword({ email, password })
      if (error) throw error
    },
    async signOut() {
      const { error } = await db.auth.signOut({ scope: 'local' })
      if (error) throw error
    },
    async load() {
      const [students, tasks, results, feeData] = await Promise.all([
        all<Student>('students'),
        all<Task>('tasks'),
        all<Result>('results'),
        money(),
      ])
      return { students, tasks, results, money: feeData }
    },
    async handIn({ task, student, score, total, photo }) {
      if (photo) {
        const { error } = await db.storage
          .from('homework')
          .upload(`${student.id}/${task.id}.jpg`, photo, { contentType: 'image/jpeg', upsert: true })
        if (error) throw error
      }
      const { error } = await db.from('results').upsert(
        {
          task_id: task.id,
          student_id: student.id,
          status: task.kind === 'homework' ? 'submitted' : 'done',
          score: score ?? null,
          total: total ?? null,
          stars: null,
          feedback: null,
          submitted_at: new Date().toISOString(),
        },
        { onConflict: 'task_id,student_id' },
      )
      if (error) throw error
    },
    async photoUrl(result) {
      const { data, error } = await db.storage
        .from('homework')
        .createSignedUrl(`${result.student_id}/${result.task_id}.jpg`, 600)
      return error ? null : data.signedUrl
    },
    async mark(resultId, mark) {
      const { error } = await db.from('results').update(mark).eq('id', resultId)
      if (error) throw error
    },
    async addTask(task) {
      const { error } = await db.from('tasks').insert(task)
      if (error) throw error
    },
    async addStudent(student, parentEmails) {
      const id = crypto.randomUUID()
      const { error } = await db.from('students').insert({ ...student, id })
      if (error) throw error
      if (!parentEmails.length) return
      const { error: linkError } = await db
        .from('guardians')
        .insert(parentEmails.map((email) => ({ student_id: id, email: email.toLowerCase() })))
      if (linkError) {
        // Don't leave a half-added student behind.
        await db.from('students').delete().eq('id', id)
        throw linkError
      }
    },
    async setRates(rates) {
      const { error } = await db.from('fee_rates').upsert(rates)
      if (error) throw error
    },
    async addFees(fees) {
      const { error } = await db.from('fees').upsert(fees, { onConflict: 'student_id,month', ignoreDuplicates: true })
      if (error) throw error
    },
    async changeFee(feeId, amount) {
      const { error } = await db.from('fees').update({ amount }).eq('id', feeId)
      if (error) throw error
    },
    async addPayment(payment) {
      const { error } = await db.from('payments').insert(payment)
      if (error) throw error
    },
    async removePayment(paymentId) {
      const { error } = await db.from('payments').delete().eq('id', paymentId)
      if (error) throw error
    },
  }
}
