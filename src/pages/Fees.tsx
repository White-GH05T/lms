import { useState, type FormEvent } from 'react'
import { FEE_DUE_DAY } from '../config'
import { api } from '../lib/api'
import { addDays, dayName } from '../lib/dates'
import {
  billFor, billsFor, billStatus, dueDay, feeReminder, money, monthName, moveMonth, thisMonth, totalLeft, unpaid, type Bill,
} from '../lib/fees'
import { useStore } from '../lib/store'
import { METHODS, type FeeData, type Payment, type Student } from '../lib/types'
import { FeeTag } from './Parent'

const NOT_SAVED = 'This did not save. Check your internet connection and try again.'

/** Runs a change, reloads the data, and keeps track of what to tell the teacher. */
function useSave() {
  const { refresh } = useStore()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function save(change: () => Promise<void>) {
    setBusy(true)
    setProblem('')
    try {
      await change()
      await refresh()
      return true
    } catch {
      setProblem(NOT_SAVED)
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, problem, setProblem, save }
}

export function Fees() {
  const { money: feeData } = useStore().data
  if (!feeData)
    return (
      <>
        <h1>Fees need one more setup step</h1>
        <p>In Supabase, open SQL Editor, paste in the file supabase/fees.sql and run it once. Then refresh this page.</p>
      </>
    )
  return <FeePages data={feeData} />
}

function FeePages({ data }: { data: FeeData }) {
  const { students: all } = useStore().data
  const [month, setMonth] = useState(thisMonth)
  const [openId, setOpenId] = useState<string | null>(null)
  const [reminder, setReminder] = useState<{ student: Student; text: string; copied: boolean } | null>(null)
  const { busy, problem, save } = useSave()

  const students = [...all].sort((a, b) => a.grade - b.grade || a.first_name.localeCompare(b.first_name))
  const rateOf = (s: Student) => data.rates.find((r) => r.student_id === s.id)?.amount ?? 0
  const bills = data.fees.filter((f) => f.month === month).map((f) => billFor(data, f))
  const missing = students.filter((s) => rateOf(s) > 0 && !bills.some((b) => b.fee.student_id === s.id))
  const received = bills.reduce((total, b) => total + b.paid, 0)
  const open = bills.find((b) => b.fee.id === openId)
  const openStudent = students.find((s) => s.id === open?.fee.student_id)
  const name = monthName(month)

  function go(by: number) {
    setMonth(moveMonth(month, by))
    setOpenId(null)
    setReminder(null)
  }
  async function remind(student: Student) {
    const text = feeReminder(student, billsFor(data, student))
    const copied = await navigator.clipboard.writeText(text).then(() => true, () => false)
    setOpenId(null)
    setReminder({ student, text, copied })
  }

  return (
    <>
      <section className="summary">
        <div className="months">
          <button className="button light" onClick={() => go(-1)} aria-label="Previous month">‹</button>
          <h1>{name}</h1>
          <button className="button light" onClick={() => go(1)} aria-label="Next month">›</button>
        </div>
        {bills.length > 0 && <p className="lead">{money(received)} received. {totalLeft(bills) > 0 ? `${money(totalLeft(bills))} still to collect.` : 'Everyone has paid.'}</p>}
        {missing.length > 0 && (
          <p>
            <button
              className="button" disabled={busy}
              onClick={() => save(() => api.addFees(missing.map((s) => ({ student_id: s.id, month, amount: rateOf(s), due_on: dueDay(month) }))))}
            >
              Add {name} fees for {missing.length} {missing.length === 1 ? 'student' : 'students'}
            </button>
          </p>
        )}
      </section>
      {problem && <p className="problem" role="alert">{problem}</p>}

      {bills.length === 0 ? (
        <p>{missing.length ? `No fees have been added for ${name} yet.` : 'Set each student’s monthly fee below to get started.'}</p>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Student</th><th className="number">Fee</th><th className="number">Paid</th><th>Status</th><th className="number">Owed, all months</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const b = bills.find((x) => x.fee.student_id === s.id)
                if (!b) return null
                const owed = totalLeft(billsFor(data, s))
                return (
                  <tr key={s.id}>
                    <th scope="row">{s.avatar} {s.first_name}</th>
                    <td className="number">{money(b.fee.amount)}</td>
                    <td className="number">{money(b.paid)}</td>
                    <td><FeeTag status={billStatus(b)} /></td>
                    <td className="number">{owed > 0 ? money(owed) : 'Nothing'}</td>
                    <td>
                      <button className="link" aria-label={`Open ${s.first_name}’s payments`} onClick={() => { setReminder(null); setOpenId(b.fee.id) }}>{b.left > 0 ? 'Record payment' : 'See payments'}</button>
                      {owed > 0 && <>{' '}<button className="link" aria-label={`Copy fee reminder about ${s.first_name}`} onClick={() => remind(s)}>Copy reminder</button></>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {open && openStudent && <FeePanel key={open.fee.id} bill={open} student={openStudent} onClose={() => setOpenId(null)} />}
      {reminder && (
        <section className="sheet" aria-live="polite">
          <h2>Reminder about {reminder.student.first_name}</h2>
          <p className="message">{reminder.text}</p>
          <p className="quiet">{reminder.copied ? 'Copied. Paste it into WhatsApp.' : 'Select the text above and copy it into WhatsApp.'}</p>
        </section>
      )}

      <EarlierMonths data={data} students={students} month={month} onOpen={setMonth} />
      <Rates students={students} rateOf={rateOf} />
    </>
  )
}

function EarlierMonths({ data, students, month, onOpen }: { data: FeeData; students: Student[]; month: string; onOpen: (month: string) => void }) {
  const owed = students
    .flatMap((s) => unpaid(billsFor(data, s)).map((bill) => ({ s, bill })))
    .filter((x) => x.bill.fee.month < month)
  if (owed.length === 0) return null
  return (
    <section>
      <h2>Still unpaid from earlier months</h2>
      <ul className="rows">
        {owed.map(({ s, bill }) => (
          <li key={bill.fee.id}>
            <div><strong>{s.first_name}, {monthName(bill.fee.month)}</strong><span>{money(bill.left)} left to pay</span></div>
            <button className="link" aria-label={`Go to ${monthName(bill.fee.month)} for ${s.first_name}`} onClick={() => { onOpen(bill.fee.month); scrollTo(0, 0) }}>Go to {monthName(bill.fee.month)}</button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function FeePanel({ bill, student, onClose }: { bill: Bill; student: Student; onClose: () => void }) {
  const { busy, problem, setProblem, save } = useSave()
  const [removing, setRemoving] = useState<string | null>(null)
  const { fee } = bill

  async function pay(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const amount = Number(f.get('amount'))
    if (amount > bill.left) return setProblem(`Only ${money(bill.left)} is left to pay for ${monthName(fee.month)}.`)
    await save(() => api.addPayment({ fee_id: fee.id, amount, paid_on: String(f.get('paid_on')), method: String(f.get('method')) as Payment['method'] }))
  }
  async function change(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const amount = Number(new FormData(e.currentTarget).get('amount'))
    if (amount < bill.paid) return setProblem(`${money(bill.paid)} is already paid, so the fee can’t be lower than that.`)
    await save(() => api.changeFee(fee.id, amount))
  }

  return (
    <section className="sheet fee-panel" ref={scrollToOnce}>
      <div className="title-row">
        <h2>{student.first_name}, {monthName(fee.month)}</h2>
        <button className="link" onClick={onClose}>Close</button>
      </div>
      <p role="status">{bill.left > 0 ? `${money(bill.left)} left to pay, due ${dayName(fee.due_on)}.` : 'Fully paid.'}</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {bill.payments.length > 0 && (
        <ul className="rows">
          {bill.payments.map((p) => (
            <li key={p.id}>
              <div><strong>{money(p.amount)}</strong><span>{p.method}, {dayName(p.paid_on)}</span></div>
              {removing === p.id ? (
                <span>Remove this payment? <button className="link" disabled={busy} onClick={() => save(() => api.removePayment(p.id))}>Yes, remove</button>{' '}<button className="link" onClick={() => setRemoving(null)}>Keep it</button></span>
              ) : (
                <button className="link" aria-label={`Remove payment of ${money(p.amount)}`} onClick={() => setRemoving(p.id)}>Remove</button>
              )}
            </li>
          ))}
        </ul>
      )}
      {bill.left > 0 && (
        <form key={bill.left} className="form" onSubmit={pay}>
          <div className="fields">
            <label>Amount received<input name="amount" type="number" min="0.01" step="0.01" required defaultValue={bill.left} /></label>
            <label>Date<input name="paid_on" type="date" required defaultValue={addDays(0)} max={addDays(0)} /></label>
            <label>Paid by<select name="method">{METHODS.map((m) => <option key={m}>{m}</option>)}</select></label>
            <button className="button" disabled={busy}>Save payment</button>
          </div>
        </form>
      )}
      <details>
        <summary>Change the fee for this month only</summary>
        <form className="form" onSubmit={change}>
          <div className="fields">
            <label>Fee for {monthName(fee.month)}<input key={fee.amount} name="amount" type="number" min="0" step="0.01" required defaultValue={fee.amount} /></label>
            <button className="button light" disabled={busy}>Save fee</button>
          </div>
          <p className="quiet">Use this for a discount, or if the student missed part of the month. Enter 0 for no fee.</p>
        </form>
      </details>
    </section>
  )
}

const scrollToOnce = (el: HTMLElement | null) => { el?.scrollIntoView({ block: 'nearest' }) }

function Rates({ students, rateOf }: { students: Student[]; rateOf: (s: Student) => number }) {
  const { busy, problem, save } = useSave()
  const [saved, setSaved] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const rates = students.map((s) => ({ student_id: s.id, amount: Number(f.get(s.id)) })).filter((r, i) => r.amount !== rateOf(students[i]))
    if (rates.length === 0) return setSaved(true)
    setSaved(await save(() => api.setRates(rates)))
  }
  if (students.length === 0) return <p>Add your students first. Then set their fees here.</p>
  return (
    <form className="sheet form" onSubmit={submit} onChange={() => setSaved(false)}>
      <h2>Monthly fee for each student</h2>
      <div className="rates">
        {students.map((s) => (
          <label key={s.id}>{s.avatar} {s.first_name}, grade {s.grade}
            <input name={s.id} type="number" min="0" step="0.01" required defaultValue={rateOf(s)} />
          </label>
        ))}
      </div>
      <p className="quiet">Fees are due on day {FEE_DUE_DAY} of each month. A new amount is used the next time you add fees. Months you already added stay the same.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {saved && <p className="saved" role="status">Monthly fees saved.</p>}
      <button className="button" disabled={busy}>Save monthly fees</button>
    </form>
  )
}
