import { Link } from 'react-router-dom'
import { Logo } from '../components'
import { CONTACT_WHATSAPP, PHONE_HOME } from '../config'
import { readPhone, showPhone } from '../lib/phone'
import { askAboutClasses } from '../lib/whatsapp'

/** The subjects as a pile of school books, top to bottom. */
const BOOKS = [
  { name: 'English', className: 'english' },
  { name: 'Tamil', own: 'தமிழ்', lang: 'ta', className: 'tamil' },
  { name: 'Arabic', own: 'العربية', lang: 'ar', className: 'arabic' },
  { name: 'Maths', className: 'maths' },
  { name: 'Science', className: 'science' },
  { name: 'Social Science', className: 'social-science' },
]

/** The first page a new parent sees. */
export function Welcome() {
  const number = readPhone(CONTACT_WHATSAPP, PHONE_HOME)
  return (
    <main className="page welcome sunny">
      <header>
        <Logo />
        <Link className="button light" to="/sign-in">Sign in</Link>
      </header>
      <div className="pitch">
        <h1>Online tuition for your child</h1>
        <p className="lead">No age limit. All children are welcome.</p>
        <p className="lead">Live classes on Google Meet.</p>
        <Link className="button" to="/register">Register your child</Link>
        {number && <p>Questions? WhatsApp us: <a href={askAboutClasses(number)} target="_blank" rel="noreferrer">{showPhone(number, PHONE_HOME)}</a></p>}
      </div>
      <section aria-labelledby="subjects">
        <h2 id="subjects">Subjects</h2>
        <ul className="pile">
          {BOOKS.map((b) => (
            <li key={b.name} className={b.className}>{b.own && <bdi lang={b.lang}>{b.own}</bdi>}<span>{b.name}</span></li>
          ))}
        </ul>
      </section>
    </main>
  )
}
