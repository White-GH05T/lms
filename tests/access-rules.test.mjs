// Runs the files in supabase/ in a real in-memory Postgres and checks who can see and change what.
// The auth and storage schemas below are small stand-ins for the ones Supabase provides.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const id = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const TEACHER = id(1), PARENT_A = id(2), PARENT_B = id(3), UNCONFIRMED = id(4), PRIYA = id(5), NEW_TEACHER = id(6)
const MAYA = id(11), DANIEL = id(12), SARA = id(13)
const QUIZ2 = id(21), HW2 = id(22), QUIZ4 = id(23), HW3 = id(24)
const ENGLISH = id(41), ENGLISH_HW = id(25)
const FEE_MAYA = id(31), FEE_SARA = id(32)
const db = new PGlite()

before(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    grant usage on schema auth, storage, public to anon, authenticated;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz,
      created_at timestamptz default now(), raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean,
      file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text, primary key (bucket_id, name));
    alter table storage.objects enable row level security;
    grant all on storage.objects to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    -- Supabase opens new public tables to these roles by default; the schema must undo it.
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `)
  const run = async (file) => db.exec(await readFile(new URL(`../supabase/${file}`, import.meta.url), 'utf8'))
  await run('schema.sql')
  await run('fees.sql')
  // This data exists before teachers.sql runs, so every test below also checks that it is carried over.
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
  await run('teachers.sql')
  await run('contacts.sql')
  await run('meet_links.sql')
  // A second teacher, Priya, has one class with Sara in it. Sara is also in the owner's Grade 2 class.
  await db.exec(`
    insert into auth.users values ('${PRIYA}', 'priya@example.com', now()), ('${NEW_TEACHER}', 'New@example.com', now());
    insert into teachers values ('${PRIYA}', 'Priya', false);
    insert into classes values ('${ENGLISH}', 'English', '${PRIYA}');
    insert into class_students values ('${ENGLISH}', '${SARA}');
    insert into tasks (id, kind, class_id, subject, topic, title, due_on, content) values
      ('${ENGLISH_HW}', 'homework', '${ENGLISH}', 'English', 't', 't', current_date, '{}');
    insert into results (task_id, student_id, status) values ('${ENGLISH_HW}', '${SARA}', 'submitted');
    insert into storage.objects values ('homework', '${SARA}/${ENGLISH_HW}.jpg');
    insert into contacts values ('${SARA}', '919876543210');
    insert into meet_links select id, 'https://meet.google.com/aaa-aaaa-aaa' from classes where id = '${ENGLISH}' or name = 'Grade 2';
  `)
  await run('registration.sql')
  await run('child_details.sql')
  await run('arabic.sql')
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
  for (const t of ['teachers', 'students', 'guardians', 'tasks', 'results', 'fee_rates', 'fees', 'payments', 'classes', 'class_students', 'contacts', 'meet_links', 'accounts'])
    await refused(null, `select * from ${t}`, { role: 'anon' })
  for (const call of [`approve_account('${PARENT_A}', true, '{}', null, '{}')`, `save_child_details('${MAYA}', 3, null, null, null)`, `stop_account('${PARENT_A}')`, `delete_account('${PARENT_A}')`])
    await refused(null, `select ${call}`, { role: 'anon' })
  assert.equal((await as(null, 'select * from storage.objects', { role: 'anon' })).rows.length, 0)
})

test('a parent sees only their own children and those results', async () => {
  const names = (await rows(PARENT_A, 'select first_name from students order by 1')).map((r) => r.first_name)
  assert.deepEqual(names, ['Daniel', 'Maya'])
  assert.equal((await rows(PARENT_A, 'select * from results')).length, 0)
  assert.equal((await rows(PARENT_B, 'select * from results')).length, 2)
  assert.equal((await rows(PARENT_A, 'select * from guardians')).length, 0)
})

test('an email that was never confirmed gives no access', async () => {
  assert.equal((await rows(UNCONFIRMED, 'select * from students')).length, 0)
})

test("a parent sees only their children's classes and the tasks in them", async () => {
  const ids = async (uid) => (await rows(uid, 'select id from tasks order by 1')).map((r) => r.id)
  assert.deepEqual(await ids(PARENT_A), [QUIZ2, HW2, QUIZ4])
  assert.deepEqual(await ids(PARENT_B), [QUIZ2, HW2, ENGLISH_HW])
  assert.deepEqual((await rows(PARENT_A, 'select name from classes order by 1')).map((r) => r.name), ['Grade 2', 'Grade 4'])
  assert.equal((await rows(PARENT_A, 'select * from class_students')).length, 2)
  assert.equal((await rows(PARENT_A, 'select * from teachers')).length, 0)
})

test('a parent can hand in work, for their own child only', async () => {
  await as(PARENT_A, handIn(QUIZ2, MAYA, { score: 1, total: 2 }))
  await as(PARENT_A, handIn(HW2, MAYA, { status: 'submitted' }))
  await refused(PARENT_A, handIn(HW2, SARA, { status: 'submitted' }))
  await refused(PARENT_A, handIn(QUIZ4, MAYA))
  await refused(PARENT_A, handIn(ENGLISH_HW, MAYA, { status: 'submitted' }))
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
  await refused(PARENT_A, `insert into teachers (user_id) values ('${PARENT_A}')`)
  await refused(PARENT_A, `insert into class_students values ('${ENGLISH}', '${MAYA}')`)
  await refused(PARENT_A, `insert into guardians values ('${SARA}', 'a@example.com')`)
  await refused(PARENT_A, `insert into tasks (kind, grade, subject, topic, title, due_on, content) values ('quiz', 2, 'Maths', 't', 't', current_date, '{}')`)
  assert.equal((await as(PARENT_A, `update students set first_name = 'X'`)).affectedRows, 0)
  assert.equal((await as(PARENT_A, 'delete from results')).affectedRows, 0)
})

test('homework photos are private to the family, their teacher and the owner', async () => {
  const photos = 'select * from storage.objects'
  assert.equal((await rows(PARENT_A, photos)).length, 0)
  assert.equal((await rows(PARENT_B, photos)).length, 2)
  assert.equal((await rows(TEACHER, photos)).length, 2)
  await as(PARENT_A, `insert into storage.objects values ('homework', '${DANIEL}/${QUIZ4}.jpg')`)
  await refused(PARENT_A, `insert into storage.objects values ('homework', '${SARA}/${QUIZ2}.jpg')`)
})

test('the owner sees every student', async () => {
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

test('the owner manages fees, and a month cannot be charged twice', async () => {
  await as(TEACHER, `insert into payments (fee_id, amount, paid_on, method) values ('${FEE_MAYA}', 1000, '2026-12-07', 'Cash')`)
  await as(TEACHER, `update fees set amount = 1000 where id = '${FEE_MAYA}'`)
  await assert.rejects(as(TEACHER, `insert into fees (student_id, month, amount, due_on) values ('${MAYA}', '2026-12', 1500, '2026-12-10')`), /unique/)
  await assert.rejects(as(TEACHER, `insert into payments (fee_id, amount, paid_on, method) values ('${FEE_MAYA}', -5, '2026-12-07', 'Cash')`), /check/)
})

test('the first teacher became the owner, and each grade became a class', async () => {
  assert.deepEqual(await rows(TEACHER, 'select user_id from teachers where is_owner'), [{ user_id: TEACHER }])
  const classes = await rows(TEACHER, `select name, (select count(*)::int from class_students where class_id = id) as n from classes order by 1`)
  assert.deepEqual(classes, [{ name: 'English', n: 1 }, { name: 'Grade 2', n: 2 }, { name: 'Grade 3', n: 0 }, { name: 'Grade 4', n: 1 }])
})

test("a teacher sees only their own classes, students, tasks, results and photos", async () => {
  assert.deepEqual((await rows(PRIYA, 'select name from classes')).map((r) => r.name), ['English'])
  assert.deepEqual((await rows(PRIYA, 'select first_name from students')).map((r) => r.first_name), ['Sara'])
  assert.deepEqual((await rows(PRIYA, 'select class_id from class_students')).map((r) => r.class_id), [ENGLISH])
  assert.deepEqual((await rows(PRIYA, 'select id from tasks')).map((r) => r.id), [ENGLISH_HW])
  assert.deepEqual((await rows(PRIYA, 'select task_id from results')).map((r) => r.task_id), [ENGLISH_HW])
  assert.deepEqual((await rows(PRIYA, 'select name from storage.objects')).map((r) => r.name), [`${SARA}/${ENGLISH_HW}.jpg`])
  assert.deepEqual((await rows(PRIYA, 'select name from teachers')).map((r) => r.name), ['Priya'])
})

test('a teacher sees no fees and no parent emails', async () => {
  for (const t of ['fee_rates', 'fees', 'payments', 'guardians'])
    assert.equal((await rows(PRIYA, `select * from ${t}`)).length, 0, t)
})

test('only an owner sees or changes WhatsApp numbers', async () => {
  for (const uid of [PRIYA, PARENT_A, PARENT_B]) {
    assert.equal((await rows(uid, 'select * from contacts')).length, 0)
    await refused(uid, `insert into contacts values ('${MAYA}', '919876543211')`)
    assert.equal((await as(uid, `update contacts set whatsapp = '919876543211'`)).affectedRows, 0)
    assert.equal((await as(uid, 'delete from contacts')).affectedRows, 0)
  }
  assert.equal((await rows(TEACHER, 'select * from contacts')).length, 1)
  const save = (n) => `insert into contacts values ('${SARA}', '${n}') on conflict (student_id) do update set whatsapp = excluded.whatsapp`
  assert.equal((await as(TEACHER, save('94771234567'))).affectedRows, 1)
  for (const bad of ['98765', '+919876543210', '0919876543210', 'call me']) await assert.rejects(as(TEACHER, save(bad)), /check/)
  await db.exec('begin')
  await db.exec(`delete from students where id = '${SARA}'`)
  const { rows: left } = await db.query('select * from contacts')
  await db.exec('rollback')
  assert.equal(left.length, 0)
})

test('a class link is seen by its families and changed only by its teacher or an owner', async () => {
  const seen = async (uid) => (await rows(uid, 'select name from meet_links join classes on id = class_id order by 1')).map((r) => r.name)
  assert.deepEqual(await seen(TEACHER), ['English', 'Grade 2'])
  assert.deepEqual(await seen(PRIYA), ['English'])
  assert.deepEqual(await seen(PARENT_A), ['Grade 2'])
  assert.deepEqual(await seen(PARENT_B), ['English', 'Grade 2'])
  const link = (code) => `https://meet.google.com/${code}`
  const [{ id: grade4 }] = await rows(TEACHER, `select id from classes where name = 'Grade 4'`)
  const add = (classId, url) => `insert into meet_links values ('${classId}', '${url}') on conflict (class_id) do update set url = excluded.url`
  assert.equal((await as(PRIYA, add(ENGLISH, link('bbb-bbbb-bbb')))).affectedRows, 1)
  assert.equal((await as(PRIYA, 'delete from meet_links')).affectedRows, 1)
  await refused(PRIYA, add(grade4, link('bbb-bbbb-bbb')))
  for (const uid of [PARENT_A, PARENT_B]) {
    await refused(uid, add(grade4, link('bbb-bbbb-bbb')))
    assert.equal((await as(uid, `update meet_links set url = '${link('bbb-bbbb-bbb')}'`)).affectedRows, 0)
    assert.equal((await as(uid, 'delete from meet_links')).affectedRows, 0)
  }
  for (const bad of ['https://example.com/aaa-aaaa-aaa', 'http://meet.google.com/aaa-aaaa-aaa', 'javascript:alert(1)', link('new')])
    await assert.rejects(as(TEACHER, add(ENGLISH, bad)), /check/)
})

test('a teacher sets and marks work for their own classes only', async () => {
  const add = (classId) => `insert into tasks (kind, class_id, subject, topic, title, due_on, content) values ('quiz', '${classId}', 'English', 't', 't', current_date, '{}')`
  const [{ id: grade2 }] = await rows(TEACHER, `select id from classes where name = 'Grade 2'`)
  await as(PRIYA, add(ENGLISH))
  await refused(PRIYA, add(grade2))
  await refused(PRIYA, `update tasks set class_id = '${grade2}'`)
  assert.equal((await as(PRIYA, `update results set status = 'checked', stars = 3`)).affectedRows, 1)
  assert.equal((await as(PRIYA, `delete from tasks where id = '${QUIZ2}'`)).affectedRows, 0)
})

test('work can be set for every subject the app offers, and no others', async () => {
  const types = await readFile(new URL('../src/lib/types.ts', import.meta.url), 'utf8')
  const subjects = [...types.match(/SUBJECTS = \[(.*?)\]/)[1].matchAll(/'(.*?)'/g)].map((m) => m[1])
  assert.ok(subjects.includes('Tamil') && subjects.includes('Arabic') && subjects.includes('Social Science'))
  const add = (subject) => `insert into tasks (kind, class_id, subject, topic, title, due_on, content) values ('quiz', '${ENGLISH}', '${subject}', 't', 't', current_date, '{}')`
  for (const s of subjects) await as(PRIYA, add(s))
  await assert.rejects(as(PRIYA, add('Cooking')), /check/)
})

test('a teacher deletes their own tasks with the photos for them, and no others', async () => {
  assert.equal((await as(PRIYA, 'delete from storage.objects')).affectedRows, 1)
  assert.equal((await as(PRIYA, `delete from storage.objects where name = '${SARA}/${HW2}.jpg'`)).affectedRows, 0)
  assert.equal((await as(PRIYA, 'delete from tasks')).affectedRows, 1)
  assert.equal((await as(PARENT_B, 'delete from storage.objects')).affectedRows, 0)
  assert.equal((await as(PARENT_B, 'delete from tasks')).affectedRows, 0)
})

test('a teacher cannot change teachers, classes or students, or become the owner', async () => {
  await refused(PRIYA, `insert into classes (name, teacher_id) values ('Mine', '${PRIYA}')`)
  await refused(PRIYA, `insert into class_students values ('${ENGLISH}', '${MAYA}')`)
  await refused(PRIYA, `insert into students (first_name, grade, avatar, pin) values ('X', 2, 'x', '1234')`)
  await refused(PRIYA, 'update teachers set is_owner = true')
  for (const change of [`update classes set teacher_id = '${PRIYA}'`, `update students set pin = '0000'`, 'delete from classes', 'delete from class_students', 'delete from students', 'delete from teachers'])
    assert.equal((await as(PRIYA, change)).affectedRows, 0, change)
})

test('the owner edits a student, with classes and the WhatsApp number, and a teacher cannot', async () => {
  const edit = `update students set first_name = 'Maya R', grade = 3, school = 'Green Park', class_time = 'Evening', online = false where id = '${MAYA}'`
  const changes = [edit, `insert into class_students values ('${ENGLISH}', '${MAYA}')`, `delete from class_students where student_id = '${MAYA}'`,
    `insert into contacts values ('${MAYA}', '919000000002')`, `insert into contacts values ('${SARA}', '919000000002') on conflict (student_id) do update set whatsapp = excluded.whatsapp`]
  for (const sql of changes) assert.equal((await as(TEACHER, sql)).affectedRows, 1, sql)
  for (const who of [PRIYA, PARENT_A]) {
    assert.equal((await as(who, edit)).affectedRows, 0)
    await refused(who, changes[1])
    await refused(who, changes[3])
  }
})

test('the owner deletes a student, a task or a class with everything that belongs to it', async () => {
  const left = async (sql) => {
    await db.exec(`begin; set local role authenticated; set local request.uid = '${TEACHER}'`)
    try {
      await db.exec(sql)
      const n = async (t, where = 'true') => (await db.query(`select count(*)::int as n from ${t} where ${where}`)).rows[0].n
      return {
        students: await n('students'), sara: await n('results', `student_id = '${SARA}'`), english: await n('results', `task_id = '${ENGLISH_HW}'`),
        places: await n('class_students', `student_id = '${SARA}'`), emails: await n('guardians', `student_id = '${SARA}'`),
        fees: await n('fees', `id = '${FEE_SARA}'`), payments: await n('payments', `fee_id = '${FEE_SARA}'`),
      }
    } finally { await db.exec('rollback') }
  }
  assert.deepEqual(await left(`delete from students where id = '${SARA}'`),
    { students: 2, sara: 0, english: 0, places: 0, emails: 0, fees: 0, payments: 0 })
  assert.deepEqual(await left(`delete from tasks where id = '${ENGLISH_HW}'`),
    { students: 3, sara: 1, english: 0, places: 2, emails: 2, fees: 1, payments: 1 })
  assert.deepEqual(await left(`delete from tasks where class_id = '${ENGLISH}'; delete from classes where id = '${ENGLISH}'`),
    { students: 3, sara: 1, english: 0, places: 1, emails: 2, fees: 1, payments: 1 })
})

test('a second owner sees everything, and neither owner can be removed from the app', async () => {
  await db.exec(`update teachers set is_owner = true where user_id = '${PRIYA}'`)
  try {
    for (const t of ['students', 'classes', 'tasks', 'results', 'fees', 'payments', 'guardians', 'contacts', 'meet_links', 'teachers'])
      assert.deepEqual((await rows(PRIYA, `select * from ${t}`)).length, (await rows(TEACHER, `select * from ${t}`)).length, t)
    assert.equal((await rows(PRIYA, 'select * from students')).length, 3)
    assert.equal((await as(PRIYA, `delete from teachers where user_id = '${TEACHER}'`)).affectedRows, 0)
    assert.equal((await as(TEACHER, `delete from teachers where user_id = '${PRIYA}'`)).affectedRows, 0)
  } finally {
    await db.exec(`update teachers set is_owner = false where user_id = '${PRIYA}'`)
  }
})

const approve = (user, { teacher = false, students = [], add = null, classes = [] } = {}) =>
  `select approve_account('${user}', ${teacher}, '{${students}}', ${add ? `'${JSON.stringify(add)}'` : 'null'}, '{${classes}}')`
const KAVIN = { first_name: 'Kavin', grade: null, avatar: 'x' }
const statusOf = async (user) => (await db.query(`select status from accounts where user_id = '${user}'`)).rows[0]?.status

// Registers someone, runs the checks as if it were committed, then removes them again.
async function registered(n, email, details, check) {
  const user = id(n)
  await db.query('insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ($1, $2, now(), $3)', [user, email, details])
  try { await check(user) } finally {
    await db.exec(`delete from teachers where user_id = '${user}'; delete from auth.users where id = '${user}'; delete from students where first_name = 'Kavin';
      delete from guardians where email = lower('${email}') and email not in ('a@example.com', 'b@example.com')`)
  }
}

test('people who could sign in before registration opened are still approved', async () => {
  for (const user of [TEACHER, PRIYA, PARENT_A, PARENT_B]) assert.equal(await statusOf(user), 'approved')
  assert.equal(await statusOf(UNCONFIRMED), 'waiting')
})

test('a new account sees nothing, even with an email that is linked to a child', async () => {
  await db.exec(`insert into guardians values ('${MAYA}', 'mum@example.com')`)
  await registered(51, 'Mum@example.com', { wants: 'teacher', status: 'approved', is_owner: true, name: 'M' }, async (user) => {
    for (const t of ['students', 'tasks', 'results', 'classes', 'fees', 'payments', 'contacts', 'meet_links', 'guardians', 'teachers', 'storage.objects'])
      assert.equal((await rows(user, `select * from ${t}`)).length, 0, t)
    assert.deepEqual((await rows(user, 'select email, status, wants from accounts')), [{ email: 'mum@example.com', status: 'waiting', wants: 'teacher' }])
    await refused(user, handIn(QUIZ2, MAYA, { score: 1, total: 2 }))
    await refused(user, `insert into storage.objects values ('homework', '${MAYA}/${HW2}.jpg')`)
    await as(TEACHER, approve(user, { students: [MAYA] }), { keep: true })
    assert.deepEqual((await rows(user, 'select first_name from students')), [{ first_name: 'Maya' }])
  })
})

test('nobody can approve themselves or change accounts, and only owners can', async () => {
  await registered(52, 'x@example.com', {}, async (user) => {
    for (const who of [user, PARENT_A, PRIYA]) {
      await assert.rejects(as(who, approve(user, { students: [MAYA] })), /Only an owner/)
      await assert.rejects(as(who, approve(user, { teacher: true })), /Only an owner/)
      await assert.rejects(as(who, `select stop_account('${PARENT_B}')`), /Only an owner/)
      await assert.rejects(as(who, `select delete_account('${user}')`), /Only an owner/)
      await refused(who, `update accounts set status = 'approved'`)
      await refused(who, `insert into accounts (user_id, email) values ('${user}', 'a@example.com')`)
      await refused(who, 'delete from accounts')
      assert.equal((await rows(who, 'select * from accounts')).length, 1, 'their own row only')
    }
  })
})

test('changing the sign-in email does not open another family', async () => {
  await registered(53, 'y@example.com', {}, async (user) => {
    await as(TEACHER, approve(user, { students: [DANIEL] }), { keep: true })
    await db.exec(`update auth.users set email = 'b@example.com' where id = '${user}'`)
    assert.deepEqual((await rows(user, 'select first_name from students')), [{ first_name: 'Daniel' }])
  })
})

test('approving can add the child, with classes and the WhatsApp number, once', async () => {
  await registered(54, 'k@example.com', { wants: 'family', name: '', child_name: ' Kavin ', whatsapp: '919000000001' }, async (user) => {
    const { rows: [a] } = await db.query(`select name, child_name, grade, pin, whatsapp from accounts where user_id = '${user}'`)
    assert.deepEqual(a, { name: '', child_name: 'Kavin', grade: null, pin: null, whatsapp: '919000000001' })
    await assert.rejects(as(TEACHER, approve(user)), /at least one child/)
    const sql = approve(user, { add: KAVIN, classes: [ENGLISH] })
    await as(TEACHER, sql, { keep: true })
    await assert.rejects(as(TEACHER, sql), /already approved/)
    assert.deepEqual((await rows(user, 'select first_name, grade, pin, details_asked from students')), [{ first_name: 'Kavin', grade: null, pin: null, details_asked: false }])
    assert.deepEqual((await rows(user, 'select id from classes')), [{ id: ENGLISH }])
    assert.equal((await rows(TEACHER, `select * from contacts where whatsapp = '919000000001'`)).length, 1)
    // The owner corrects the child, stops the account and then deletes it.
    await as(TEACHER, approve(user, { students: [MAYA] }), { keep: true })
    assert.deepEqual((await rows(user, 'select first_name from students')), [{ first_name: 'Maya' }])
    await assert.rejects(as(TEACHER, `select delete_account('${user}')`), /Stop this account/)
    await as(TEACHER, `select stop_account('${user}')`, { keep: true })
    assert.equal((await rows(user, 'select * from students')).length, 0)
    await as(TEACHER, `select delete_account('${user}')`, { keep: true })
    assert.equal(await statusOf(user), undefined)
    assert.equal((await db.query(`select 1 from students where first_name in ('Kavin', 'Maya')`)).rows.length, 2)
  })
})

test('a parent can fill in or skip the details of their own child only', async () => {
  const details = (child, rest) => `select save_child_details('${child}', ${rest})`
  const read = async (uid, child) => (await rows(uid, `select grade, school, class_time, online, details_asked from students where id = '${child}'`))[0]
  const before = await read(TEACHER, MAYA)
  assert.equal(before.details_asked, true, 'children who were already here are not asked')
  await db.exec(`insert into students (id, first_name, avatar) values ('${id(14)}', 'Nila', 'x'); insert into guardians values ('${id(14)}', 'a@example.com')`)
  try {
    assert.equal((await read(PARENT_A, id(14))).details_asked, false)
    await as(PARENT_A, details(id(14), 'null, null, null, null'), { keep: true })
    assert.deepEqual(await read(PARENT_A, id(14)), { grade: null, school: null, class_time: null, online: null, details_asked: true })
    await as(PARENT_A, details(id(14), `5, ' Green Park ', 'Evening', true`), { keep: true })
    assert.deepEqual(await read(PARENT_A, id(14)), { grade: 5, school: 'Green Park', class_time: 'Evening', online: true, details_asked: true })
    await assert.rejects(as(PARENT_A, details(id(14), '99, null, null, null')), /check constraint/)
    for (const who of [PARENT_B, PRIYA, TEACHER, UNCONFIRMED]) await assert.rejects(as(who, details(MAYA, 'null, null, null, null')), /Only a parent/)
    assert.equal((await as(PARENT_A, `update students set school = 'x'`)).affectedRows, 0, 'only through the function')
    assert.deepEqual(await read(TEACHER, MAYA), before)
  } finally {
    await db.exec(`delete from students where id = '${id(14)}'`)
  }
})

test('details that do not fit never stop someone from registering', async () => {
  await registered(55, 'z@example.com', { wants: 'owner', name: 'n'.repeat(500), child_name: ' ', grade: '99', pin: 'abcd', whatsapp: 'call me' }, async (user) => {
    const { rows: [a] } = await db.query(`select wants, length(name) as n, child_name, grade, pin, whatsapp from accounts where user_id = '${user}'`)
    assert.deepEqual(a, { wants: 'family', n: 60, child_name: null, grade: null, pin: null, whatsapp: null })
  })
  await registered(56, 'w@example.com', null, async (user) => assert.equal(await statusOf(user), 'waiting'))
})

test('the owner adds and removes teachers, who then lose all access', async () => {
  await as(TEACHER, approve(NEW_TEACHER, { teacher: true }), { keep: true })
  assert.equal((await rows(NEW_TEACHER, 'select * from teachers')).length, 1)
  assert.equal((await rows(NEW_TEACHER, 'select * from students')).length, 0)
  await assert.rejects(as(TEACHER, `select stop_account('${PRIYA}')`), /Remove this teacher/)
  await assert.rejects(as(TEACHER, `select delete_account('${TEACHER}')`), /Stop this account/)
  await assert.rejects(as(TEACHER, `delete from teachers where user_id = '${PRIYA}'`), /foreign key/)
  assert.equal((await as(TEACHER, `delete from teachers where user_id = '${TEACHER}'`)).affectedRows, 0)
  assert.equal((await as(TEACHER, `delete from teachers where user_id = '${NEW_TEACHER}'`, { keep: true })).affectedRows, 1)
  // Moving the class to the owner takes it away from Priya at once.
  await as(TEACHER, `update classes set teacher_id = '${TEACHER}' where id = '${ENGLISH}'`, { keep: true })
  for (const t of ['students', 'tasks', 'results', 'storage.objects'])
    assert.equal((await rows(PRIYA, `select * from ${t}`)).length, 0, t)
})

test('the grammar course adds a class with complete, answerable work, once', async () => {
  const course = await readFile(new URL('../supabase/courses/basic-english-grammar.sql', import.meta.url), 'utf8')
  const tidy = (x) => x.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ') // the same as TaskPage.tsx
  await db.exec('begin')
  try {
    await db.exec(course)
    await db.exec(course)
    const { rows: classes } = await db.query(`select id, teacher_id from classes where name = 'Basic English Grammar'`)
    assert.equal(classes.length, 1)
    assert.equal(classes[0].teacher_id, TEACHER)
    const { rows: tasks } = await db.query(`select *, due_on::text as due, due_on > current_date as later from tasks where class_id = '${classes[0].id}' order by due_on`)
    const of = (kind) => tasks.filter((t) => t.kind === kind)
    assert.deepEqual([of('lesson').length, of('quiz').length, of('homework').length], [12, 13, 13])
    assert.equal(new Set(tasks.map((t) => t.due)).size, 38, 'one task a day at most')
    for (const t of tasks) {
      assert.ok(t.later && t.subject === 'English' && t.title.length <= 80 && t.topic.length <= 40, t.title)
      if (t.kind === 'lesson') assert.ok(t.content.steps.length >= 5 && t.content.steps.every((s) => s.trim()), t.title)
      if (t.kind === 'homework') assert.ok(t.content.instructions.length > 40, t.title)
      for (const q of t.content.questions ?? []) {
        assert.ok(q.prompt && q.why && q.answer, q.prompt)
        if (!q.options) { assert.match(q.answer, /^[a-z]+$/); assert.match(q.prompt, /Type/); continue }
        // Answers are compared without capitals, so two options must not differ only by those.
        assert.equal(new Set(q.options.map(tidy)).size, q.options.length, q.prompt)
        assert.ok(q.options.length >= 2 && q.options.includes(q.answer), q.prompt)
      }
    }
    assert.equal(of('quiz').flatMap((t) => t.content.questions).length, 116)
  } finally {
    await db.exec('rollback')
  }
})
