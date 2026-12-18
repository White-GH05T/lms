# Tuition LMS

A web app for a small tuition class: students do lessons, quizzes and homework, parents see progress, and the teacher sets and checks work.

## Try the demo

```bash
npm install
npm run dev
```

Open http://localhost:5180. The demo uses made-up children and saves changes only in your browser. Every child's secret number is 1234.

To use your own name, change `src/config.ts` and the `<title>` in `index.html`.

## Connect Supabase

The demo is replaced by real sign-ins as soon as both keys below are set.

1. Create a project at supabase.com. Pick the region nearest your students.
2. In **SQL Editor**, paste all of `supabase/schema.sql` and run it once. It creates the tables, the private photo storage and the access rules. Then do the same with `supabase/fees.sql` (fees and payments), `supabase/teachers.sql` (classes, and a separate view for each teacher), `supabase/contacts.sql` (parents' WhatsApp numbers) and `supabase/meet_links.sql` (online classes), in that order.
3. In the **Authentication** settings, turn off new user sign-ups and leave email confirmation on. Only people you add can then get in.
4. In **Authentication > Users**, add yourself with an email and password, and mark the email as confirmed. Copy your user ID.
5. In **SQL Editor**, make yourself the owner:
   `insert into teachers (user_id, name, is_owner) values ('your-user-id', 'Your name', true);`
6. Copy `.env.example` to `.env.local` and fill in the project URL and the publishable (anon) key. Never use the secret or service_role key here.
7. Restart `npm run dev` and sign in.

For each teacher: add them in **Authentication > Users** the same way, then add them on the app's **Classes and teachers** page with the same email and give them a class. They see only the students and work in their own classes, and can delete their own tasks. They don't see fees, parent emails or WhatsApp numbers. Only an owner can add teachers, classes and students. To make a teacher an owner too, run `update teachers set is_owner = true where user_id = 'their-user-id';` in **SQL Editor**.

For each family: add the parent in **Authentication > Users** the same way, then add their child on the app's **Students** page using the same email. The email is what links them, so check the spelling.

For online classes: create a Google Meet link for each class and save it under **Online classes** on the **Overview** page. Students in that class then see a **Join class** button. If a link gets out, make a new one and replace it.

## Ready-made course

`supabase/courses/basic-english-grammar.sql` adds a class with a 13-week basic English grammar course: 12 lessons, 13 quizzes and 13 homework tasks. Run it in **SQL Editor**, then add students to the class on **Classes and teachers**.

## Put it online

Run `npm run build` with `.env.local` filled in, then upload everything inside `dist` (including the hidden `.htaccess` file) to the site's `public_html` folder on Hostinger. Pushing to GitHub does not update the site.

## Before real children use it

- Get each parent's consent and check your country's rules on children's data.
- Sign in as two different test parents and confirm that neither sees the other's child.
- Export the database regularly. The free plan has no automatic backups.
- Delete old homework photos each term in **Storage > homework**.
- If a teacher leaves, give their classes to someone else and remove them on **Classes and teachers**. Then delete their user in **Authentication > Users**.
- If a family leaves, delete the child on the **Students** page. This also removes their work, photos, fees and payments, so export those first if you need them for your accounts. Then delete the parent's user in **Authentication > Users**.

## Good to know

- The secret number only stops brothers and sisters opening each other's work. The parent's sign-in protects the data.
- Fees are records only: the app takes no payments. The currency, due day and phone country code are in `src/config.ts`.
- Quiz answers are checked in the browser, so use quizzes for practice and not for exams.

## Checks

`npm test` runs the database access rules in a real in-memory Postgres. `npm run build` checks the code and builds the site.
