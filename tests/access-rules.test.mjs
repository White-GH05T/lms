// Runs the files in supabase/ in a real in-memory Postgres and checks who can see and change what.
// The auth and storage schemas below are small stand-ins for the ones Supabase provides.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const id = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const TEACHER = id(1), PARENT_A = id(2), PARENT_B = id(3), UNCONFIRMED = id(4)
const MAYA = id(11), DANIEL = id(12), SARA = id(13)
const QUIZ2 = id(21), HW2 = id(22), QUIZ4 = id(23), HW3 = id(24)
const FEE_MAYA = id(31), FEE_SARA = id(32)
const db = new PGlite()

before(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    grant usage on schema auth, storage, public to anon, authenticated;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean,
      file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text, primary key (bucket_id, name));
    alter table storage.objects enable row level security;
    grant all on storage.objects to anon, authenticated;
    -- Supabase opens new public tables to these roles by default; the schema must undo it.
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `)
  for (const file of ['schema.sql', 'fees.sql'])
    await db.exec(await readFile(new URL(`../supabase/${file}`, import.meta.url), 'utf8'))
  await db.exec(`
    insert into auth.users values
      ('${TEACHER}', 'teacher@example.com', now()), ('${PARENT_A}', 'A@example.com', now()),
      ('${PARENT_B}', 'b@example.com', now()), ('${UNCONFIRMED}', 'c@example.com', null);
    insert into teachers values ('${TEACHER}');
    insert into students values ('${MAYA}', 'Maya', 2, 'x', '1234'),
      ('${DANIEL}', 'Daniel', 4, 'x', '1234'), ('${SARA}', 'Sara', 2, 'x', '1234');
    insert into guardians values ('${MAYA}', 'a@example.com'), ('${DANIEL}', 'a@example.com'),
      ('${SARA}', 'b@example.com'), ('${SARA}', 'c@example.com');
    insert into tasks values
      ('${QUIZ2}', 'quiz', 2, 'Maths', 't', 't', current_date, '{}'),
      ('${HW2}', 'homework', 2, 'Maths', 't', 't', current_date, '{}'),
      ('${HW3}', 'homework', 3, 'Maths', 't', 't', current_date, '{}'),
      ('${QUIZ4}', 'quiz', 4, 'Maths', 't', 't', current_date, '{}');
    insert into results (task_id, student_id, status, score, total) values ('${QUIZ2}', '${SARA}', 'done', 1, 2);
    insert into storage.objects values ('homework', '${SARA}/${HW2}.jpg');
    insert into fee_rates values ('${MAYA}', 1500), ('${SARA}', 1200);
    insert into fees values ('${FEE_MAYA}', '${MAYA}', '2026-12', 1500, '2026-12-10'),
      ('${FEE_SARA}', '${SARA}', '2026-12', 1200, '2026-12-10');
    insert into payments (fee_id, amount, paid_on, method) values
      ('${FEE_MAYA}', 500, '2026-12-05', 'Cash'), ('${FEE_SARA}', 1200, '2026-12-06', 'UPI');
  `)
})

// Runs one statement as a signed-in user, then undoes it unless keep is set.
async function as(uid, sql, { keep = false, role = 'authenticated' } = {}) {
  await db.exec('begin')
  try {
    await db.exec(`set local role ${role}; set local request.uid = '${uid ?? ''}'`)
    const res = await db.query(sql)
    await db.exec(keep ? 'commit' : 'rollback')
    return res
  } catch (e) {
    await db.exec('rollback')
    throw e
  }
}
const rows = async (uid, sql) => (await as(uid, sql)).rows
const refused = (uid, sql, opts) => assert.rejects(as(uid, sql, opts), /row-level security|permission denied/)
const handIn = (task, student, extra = {}) => {
  const r = { task_id: task, student_id: student, status: 'done', ...extra }
  return `insert into results (${Object.keys(r)}) values (${Object.values(r).map((v) => `'${v}'`)})`
}

test('visitors who are not signed in get nothing', async () => {
  for (const t of ['teachers', 'students', 'guardians', 'tasks', 'results', 'fee_rates', 'fees', 'payments'])
    await refused(null, `select * from ${t}`, { role: 'anon' })
  assert.equal((await as(null, 'select * from storage.objects', { role: 'anon' })).rows.length, 0)
})

test('a parent sees only their own children and those results', async () => {
  const names = (await rows(PARENT_A, 'select first_name from students order by 1')).map((r) => r.first_name)
  assert.deepEqual(names, ['Daniel', 'Maya'])
  assert.equal((await rows(PARENT_A, 'select * from results')).length, 0)
  assert.equal((await rows(PARENT_B, 'select * from results')).length, 1)
  assert.equal((await rows(PARENT_A, 'select * from guardians')).length, 0)
})

test('an unconfirmed email gives no access', async () => {
  assert.equal((await rows(UNCONFIRMED, 'select * from students')).length, 0)
})

test("a parent sees only tasks for their children's grades", async () => {
  const grades = (await rows(PARENT_A, 'select distinct grade from tasks order by 1')).map((r) => r.grade)
  assert.deepEqual(grades, [2, 4])
})

test('a parent can hand in work, for their own child only', async () => {
  await as(PARENT_A, handIn(QUIZ2, MAYA, { score: 1, total: 2 }))
  await as(PARENT_A, handIn(HW2, MAYA, { status: 'submitted' }))
  await refused(PARENT_A, handIn(HW2, SARA, { status: 'submitted' }))
  await refused(PARENT_A, handIn(QUIZ4, MAYA))
})

test('a parent cannot mark homework or write feedback', async () => {
  await refused(PARENT_A, handIn(HW2, MAYA, { status: 'checked' }))
  await refused(PARENT_A, handIn(HW2, MAYA, { status: 'submitted', stars: 3 }))
  await refused(PARENT_A, handIn(HW2, MAYA, { status: 'submitted', feedback: 'Great' }))
})

test('work can be handed in again until the teacher checks it', async () => {
  await as(PARENT_A, handIn(HW2, MAYA, { status: 'submitted' }), { keep: true })
  await as(TEACHER, `update results set status = 'redo', feedback = 'Try again' where student_id = '${MAYA}'`, { keep: true })
  const again = `update results set status = 'submitted', feedback = null where student_id = '${MAYA}'`
  assert.equal((await as(PARENT_A, again, { keep: true })).affectedRows, 1)
  await as(TEACHER, `update results set status = 'checked', stars = 2 where student_id = '${MAYA}'`, { keep: true })
  assert.equal((await as(PARENT_A, `update results set status = 'submitted', stars = null where student_id = '${MAYA}'`)).affectedRows, 0)
  await refused(PARENT_A, `insert into storage.objects values ('homework', '${MAYA}/${HW2}.jpg')`)
})

test('a parent cannot change students, tasks or become a teacher', async () => {
  await refused(PARENT_A, `insert into teachers values ('${PARENT_A}')`)
  await refused(PARENT_A, `insert into guardians values ('${SARA}', 'a@example.com')`)
  await refused(PARENT_A, `insert into tasks (kind, grade, subject, topic, title, due_on, content) values ('quiz', 2, 'Maths', 't', 't', current_date, '{}')`)
  assert.equal((await as(PARENT_A, `update students set first_name = 'X'`)).affectedRows, 0)
  assert.equal((await as(PARENT_A, 'delete from results')).affectedRows, 0)
})

test('homework photos are private to the family and the teacher', async () => {
  const photos = 'select * from storage.objects'
  assert.equal((await rows(PARENT_A, photos)).length, 0)
  assert.equal((await rows(PARENT_B, photos)).length, 1)
  assert.equal((await rows(TEACHER, photos)).length, 1)
  await as(PARENT_A, `insert into storage.objects values ('homework', '${DANIEL}/${QUIZ4}.jpg')`)
  await refused(PARENT_A, `insert into storage.objects values ('homework', '${SARA}/${QUIZ2}.jpg')`)
})

test('the teacher sees every student', async () => {
  assert.equal((await rows(TEACHER, 'select * from students')).length, 3)
})

test("a parent sees only their own children's fees and payments", async () => {
  assert.deepEqual((await rows(PARENT_A, 'select id from fees')).map((r) => r.id), [FEE_MAYA])
  assert.deepEqual((await rows(PARENT_A, 'select fee_id from payments')).map((r) => r.fee_id), [FEE_MAYA])
  assert.deepEqual((await rows(PARENT_B, 'select fee_id from payments')).map((r) => r.fee_id), [FEE_SARA])
  assert.equal((await rows(PARENT_A, 'select * from fee_rates')).length, 0)
  assert.equal((await rows(UNCONFIRMED, 'select * from fees')).length, 0)
})

test('a parent cannot change a fee or record a payment', async () => {
  await refused(PARENT_A, `insert into payments (fee_id, amount, paid_on, method) values ('${FEE_MAYA}', 1000, '2026-12-07', 'Cash')`)
  await refused(PARENT_A, `insert into fees (student_id, month, amount, due_on) values ('${MAYA}', '2027-01', 0, '2027-01-10')`)
  for (const change of ['update fees set amount = 0', 'update payments set amount = 9999', 'delete from fees', 'delete from payments'])
    assert.equal((await as(PARENT_A, change)).affectedRows, 0, change)
})

test('the teacher manages fees, and a month cannot be charged twice', async () => {
  await as(TEACHER, `insert into payments (fee_id, amount, paid_on, method) values ('${FEE_MAYA}', 1000, '2026-12-07', 'Cash')`)
  await as(TEACHER, `update fees set amount = 1000 where id = '${FEE_MAYA}'`)
  await assert.rejects(as(TEACHER, `insert into fees (student_id, month, amount, due_on) values ('${MAYA}', '2026-12', 1500, '2026-12-10')`), /unique/)
  await assert.rejects(as(TEACHER, `insert into payments (fee_id, amount, paid_on, method) values ('${FEE_MAYA}', -5, '2026-12-07', 'Cash')`), /check/)
})
