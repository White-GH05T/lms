import { createClient } from '@supabase/supabase-js'
import type { Account, Api, Class, Contact, Fee, FeeRate, MeetLink, Payment, Result, Student, Task, Teacher } from './types'

const PAGE = 1000 // Supabase returns at most this many rows per request.

export function createSupabaseApi(url: string, key: string): Api {
  const db = createClient(url, key)

  async function all<T>(table: string, key = 'id', key2 = key): Promise<T[]> {
    const rows: T[] = []
    for (;;) {
      const { data, error } = await db.from(table).select('*').order(key).order(key2).range(rows.length, rows.length + PAGE - 1)
      if (error) throw error
      rows.push(...(data as T[]))
      if (data.length < PAGE) return rows
    }
  }

  async function removePhotos(paths: string[]) {
    if (!paths.length) return
    const { error } = await db.storage.from('homework').remove(paths)
    if (error) throw error
  }

  return {
    async role() {
      const { data } = await db.auth.getSession()
      if (!data.session) return null
      const me = data.session.user.id
      const [teacher, account] = await Promise.all([
        db.from('teachers').select('is_owner').eq('user_id', me).maybeSingle(),
        db.from('accounts').select('status').eq('user_id', me).maybeSingle(),
      ])
      if (teacher.error) throw teacher.error
      if (account.error) throw account.error
      if (teacher.data) return teacher.data.is_owner ? 'owner' : 'teacher'
      const status = account.data?.status as Account['status'] | undefined
      return status === 'approved' ? 'family' : status ?? 'stopped'
    },
    async myAccount() {
      const { data: auth } = await db.auth.getSession()
      if (!auth.session) return null
      const { data, error } = await db.from('accounts').select('*').eq('user_id', auth.session.user.id).maybeSingle()
      if (error) throw error
      return data && { ...(data as Omit<Account, 'student_ids'>), student_ids: [] }
    },
    async signIn(email, password) {
      const { error } = await db.auth.signInWithPassword({ email, password })
      if (error) throw error
    },
    async signOut() {
      const { error } = await db.auth.signOut({ scope: 'local' })
      if (error) throw error
    },
    async register(email, password, details) {
      const { data, error } = await db.auth.signUp({ email, password, options: { data: details } })
      if (error) throw error
      return data.session !== null
    },
    async approve(userId, asTeacher, studentIds, added) {
      const { error } = await db.rpc('approve_account', {
        p_user: userId, p_teacher: asTeacher, p_students: studentIds, p_new: added?.student ?? null, p_classes: added?.classIds ?? [],
      })
      if (error) throw error
    },
    async stopAccount(userId) {
      const { error } = await db.rpc('stop_account', { p_user: userId })
      if (error) throw error
    },
    async removeAccount(userId) {
      const { error } = await db.rpc('delete_account', { p_user: userId })
      if (error) throw error
    },
    async load() {
      const { data: auth } = await db.auth.getSession()
      const [teachers, classes, meetLinks, places, students, tasks, results, contacts, accounts, guardians, rates, fees, payments] = await Promise.all([
        all<Teacher>('teachers', 'user_id'),
        all<Omit<Class, 'student_ids'>>('classes'),
        all<MeetLink>('meet_links', 'class_id'),
        all<{ class_id: string; student_id: string }>('class_students', 'class_id', 'student_id'),
        all<Student>('students'),
        all<Task>('tasks'),
        all<Result>('results'),
        all<Contact>('contacts', 'student_id'),
        all<Omit<Account, 'student_ids'>>('accounts', 'user_id'),
        all<{ student_id: string; email: string }>('guardians', 'student_id', 'email'),
        all<FeeRate>('fee_rates', 'student_id'),
        all<Fee>('fees'),
        all<Payment>('payments'),
      ])
      return {
        me: auth.session?.user.id ?? null,
        teachers, meetLinks, students, tasks, results, contacts,
        classes: classes.map((c) => ({ ...c, student_ids: places.filter((p) => p.class_id === c.id).map((p) => p.student_id) })),
        accounts: accounts.map((a) => ({ ...a, student_ids: guardians.filter((g) => g.email === a.email).map((g) => g.student_id) })),
        money: { rates, fees, payments },
      }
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
    async addStudent(student, parentEmails, classIds, whatsapp) {
      const id = crypto.randomUUID()
      const { error } = await db.from('students').insert({ ...student, id })
      if (error) throw error
      const links = [
        parentEmails.length && db.from('guardians').insert(parentEmails.map((email) => ({ student_id: id, email: email.toLowerCase() }))),
        classIds.length && db.from('class_students').insert(classIds.map((class_id) => ({ class_id, student_id: id }))),
        whatsapp && db.from('contacts').insert({ student_id: id, whatsapp }),
      ].filter((x) => x !== 0 && x !== null && x !== '')
      const linkError = (await Promise.all(links)).find((r) => r.error)?.error
      if (linkError) {
        // Don't leave a half-added student behind.
        await db.from('students').delete().eq('id', id)
        throw linkError
      }
    },
    async saveDetails(studentId, d) {
      const { error } = await db.rpc('save_child_details', {
        p_student: studentId, p_grade: d.grade, p_school: d.school, p_time: d.class_time, p_online: d.online,
      })
      if (error) throw error
    },
    async saveStudent(student_id, student, classIds, whatsapp) {
      const { error } = await db.from('students').update(student).eq('id', student_id)
      if (error) throw error
      const { data: old, error: readError } = await db.from('class_students').select('class_id').eq('student_id', student_id)
      if (readError) throw readError
      const before = old.map((x) => x.class_id as string)
      const joined = classIds.filter((id) => !before.includes(id))
      const left = before.filter((id) => !classIds.includes(id))
      const changes = await Promise.all([
        whatsapp ? db.from('contacts').upsert({ student_id, whatsapp }) : db.from('contacts').delete().eq('student_id', student_id),
        ...(joined.length ? [db.from('class_students').insert(joined.map((class_id) => ({ class_id, student_id })))] : []),
        ...(left.length ? [db.from('class_students').delete().eq('student_id', student_id).in('class_id', left)] : []),
      ])
      const failed = changes.find((r) => r.error)?.error
      if (failed) throw failed
    },
    // Photos go first. If anything fails, the rest is still there to try again.
    async removeStudent(studentId) {
      const { data: photos, error: listError } = await db.storage.from('homework').list(studentId, { limit: 1000 })
      if (listError) throw listError
      await removePhotos(photos.map((p) => `${studentId}/${p.name}`))
      const { error } = await db.from('students').delete().eq('id', studentId)
      if (error) throw error
    },
    async removeTask(taskId) {
      const { data: work, error: workError } = await db.from('results').select('student_id').eq('task_id', taskId)
      if (workError) throw workError
      await removePhotos(work.map((r) => `${r.student_id}/${taskId}.jpg`))
      const { error } = await db.from('tasks').delete().eq('id', taskId)
      if (error) throw error
    },
    async removeClass(classId) {
      const { data: work, error: workError } = await db
        .from('results').select('student_id, task_id, tasks!inner(class_id, kind)')
        .eq('tasks.class_id', classId).eq('tasks.kind', 'homework')
      if (workError) throw workError
      await removePhotos(work.map((r) => `${r.student_id}/${r.task_id}.jpg`))
      const { error: taskError } = await db.from('tasks').delete().eq('class_id', classId)
      if (taskError) throw taskError
      const { error } = await db.from('classes').delete().eq('id', classId)
      if (error) throw error
    },
    async saveClass({ student_ids, ...c }) {
      const { error } = await db.from('classes').upsert(c)
      if (error) throw error
      const { data: old, error: readError } = await db.from('class_students').select('student_id').eq('class_id', c.id)
      if (readError) throw readError
      const before = old.map((x) => x.student_id as string)
      const joined = student_ids.filter((id) => !before.includes(id))
      const left = before.filter((id) => !student_ids.includes(id))
      if (joined.length) {
        const { error } = await db.from('class_students').insert(joined.map((student_id) => ({ class_id: c.id, student_id })))
        if (error) throw error
      }
      if (left.length) {
        const { error } = await db.from('class_students').delete().eq('class_id', c.id).in('student_id', left)
        if (error) throw error
      }
    },
    meetLinks: () => all<MeetLink>('meet_links', 'class_id'),
    async setMeetLink(class_id, url) {
      const { error } = url
        ? await db.from('meet_links').upsert({ class_id, url })
        : await db.from('meet_links').delete().eq('class_id', class_id)
      if (error) throw error
    },
    async removeTeacher(userId) {
      const { error } = await db.from('teachers').delete().eq('user_id', userId)
      if (error) throw error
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
