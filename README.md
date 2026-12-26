# Tuition LMS

A web app for a small tuition class: students join online classes and do lessons, quizzes and homework, parents see progress, and the teacher sets and checks work.

## Try the demo

```bash
npm install
npm run dev
```

Open http://localhost:5180. The demo uses made-up children and saves changes only in your browser. To try registering, open **Register** in one tab, then approve the account as the owner in a second tab. The first tab opens by itself within 15 seconds.

To use your own name, change `src/config.ts` and the `<title>` in `index.html`. Also put the number that should receive new parents' WhatsApp messages in `ADMIN_WHATSAPP` in `src/config.ts`. It becomes visible to anyone who registers. The number for questions on the home page is `CONTACT_WHATSAPP`, and the text and subjects there are in `src/pages/Welcome.tsx`.

## Connect Supabase

The demo is replaced by real sign-ins as soon as both keys below are set.

1. Create a project at supabase.com. Pick the region nearest your students.
2. In **SQL Editor**, paste all of `supabase/schema.sql` and run it once. It creates the tables, the private photo storage and the access rules. Then do the same with `supabase/fees.sql` (fees and payments), `supabase/teachers.sql` (classes, and a separate view for each teacher), `supabase/contacts.sql` (parents' WhatsApp numbers), `supabase/meet_links.sql` (online classes), `supabase/registration.sql` (accounts that wait for approval), `supabase/child_details.sql` (short registration, and details parents can add) and `supabase/arabic.sql` (Arabic as a subject), in that order.
3. Only after step 2: in the **Authentication** settings, turn on new user sign-ups and turn off email confirmation. Supabase's free email service does not send to the public, so confirmation emails would not arrive. New accounts see nothing until an owner approves them.
4. In **Authentication > Users**, add yourself with an email and password, and mark the email as confirmed. Copy your user ID.
5. In **SQL Editor**, make yourself the owner:
   `insert into teachers (user_id, name, is_owner) values ('your-user-id', 'Your name', true);`
6. Copy `.env.example` to `.env.local` and fill in the project URL and the publishable (anon) key. Never use the secret or service_role key here.
7. Restart `npm run dev` and sign in.

For each teacher: they choose **I am a teacher** on the register page, and you approve them as a teacher on **Accounts**. Then give them a class on **Classes and teachers**. They see only the students and work in their own classes, and can delete their own tasks. They don't see fees, parent emails or WhatsApp numbers. Only an owner can approve accounts, and add or edit classes and students. To make a teacher an owner too, run `update teachers set is_owner = true where user_id = 'their-user-id';` in **SQL Editor**.

For each family:

1. Put the QR code and link from **Accounts > Invite parents** in your ad. Open that page on your real website, because the code opens the site it was made on.
2. The parent types the child's name, a WhatsApp number, an email and a password. WhatsApp then opens with a message to you, and they press Send.
3. On **Accounts**, check that the message came from the number shown, tick the child's classes and approve. WhatsApp opens with a message to the parent, and you press Send.
4. The parent's page opens by itself. They can add the grade, school, tuition time and whether they accept online classes, or skip it. You see the answers on **Students**, where **Edit** changes them.

Emails are not checked by anyone, so make sure you know who it is before you approve. You can also add a child on **Students** with the parent's email before they register; the child is then already ticked when you approve. For brothers and sisters, approve the parent, then add the other children and tick them under **Change** on **Accounts**.

To see who finished a task: open **Lessons and tasks**, choose the subject and click the task. It lists who has finished, with scores, stars and photos, and who has not.

For online classes: create a Google Meet link for each class and save it under **Online classes** on the **Overview** page. Students in that class then see a **Join class** button within about 15 seconds, without refreshing. To teach from a PDF, share your screen in Google Meet. If a link gets out, make a new one and replace it.

## Ready-made course

`supabase/courses/basic-english-grammar.sql` adds a class with a 13-week basic English grammar course: 12 lessons, 13 quizzes and 13 homework tasks. Run it in **SQL Editor**, then add students to the class on **Classes and teachers**.

## Put it online

The site runs on Vercel, in the project `tuition-lms`. Pushing to `main` on GitHub builds and publishes it. Run any new file in `supabase/` before you push the code that needs it.

`VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` are set in the Vercel project for Production only. Other branches get a preview with the made-up demo data, so they never touch real children's records.

Any other web host works too: run `npm run build` with `.env.local` filled in, then upload everything inside `dist`, including the hidden `.htaccess` file.

## Before real children use it

- Get each parent's consent and check your country's rules on children's data.
- Sign in as two different test parents and confirm that neither sees the other's child.
- Export the database regularly. The free plan has no automatic backups.
- Delete old homework photos each term in **Storage > homework**.
- If a teacher leaves, give their classes to someone else and remove them on **Classes and teachers**. Then stop and delete their account on **Accounts**.
- If a family leaves, delete the child on the **Students** page. This also removes their work, photos, fees and payments, so export those first if you need them for your accounts. Then stop and delete the parent's account on **Accounts**.

## Good to know

- The parent's sign-in protects the data. Brothers and sisters who share it can open each other's work.
- WhatsApp messages are typed for you, but someone always has to press Send.
- A waiting account, and a child whose class has no Google Meet link yet, make one small check every 15 seconds while the page is on screen.
- Supabase pauses a free project after a week without activity. Open it in the Supabase dashboard to start it again.
- Fees are records only: the app takes no payments. The currency, due day and phone country code are in `src/config.ts`.
- Quiz answers are checked in the browser, so use quizzes for practice and not for exams.

## Checks

`npm test` runs the database access rules in a real in-memory Postgres. `npm run build` checks the code and builds the site.
