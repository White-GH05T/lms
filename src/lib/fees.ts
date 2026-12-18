import { CURRENCY, CURRENCY_LOCALE, FEE_DUE_DAY, TUITION_NAME } from '../config'
import { addDays, dayName, isLate } from './dates'
import type { Fee, FeeData, Payment, Student } from './types'

const cents = (n: number) => Math.round(n * 100) / 100
const sum = (list: { amount: number }[]) => cents(list.reduce((total, x) => total + x.amount, 0))

export const money = (n: number) =>
  new Intl.NumberFormat(CURRENCY_LOCALE, {
    style: 'currency', currency: CURRENCY, minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2,
  }).format(n)

export const thisMonth = () => addDays(0).slice(0, 7)

export function moveMonth(month: string, by: number) {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + by, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function monthName(month: string) {
  const sameYear = month.slice(0, 4) === thisMonth().slice(0, 4)
  return new Date(`${month}-01T12:00`).toLocaleDateString('en-GB', { month: 'long', ...(!sameYear && { year: 'numeric' }) })
}

export const dueDay = (month: string) => `${month}-${String(FEE_DUE_DAY).padStart(2, '0')}`

export interface Bill { fee: Fee; payments: Payment[]; paid: number; left: number; late: boolean }

export function billFor(data: FeeData, fee: Fee): Bill {
  const payments = data.payments.filter((p) => p.fee_id === fee.id).sort((a, b) => a.paid_on.localeCompare(b.paid_on))
  const paid = sum(payments)
  const left = cents(fee.amount - paid)
  return { fee, payments, paid, left, late: left > 0 && isLate(fee.due_on) }
}

/** One student's months, newest first. */
export const billsFor = (data: FeeData, student: Student) =>
  data.fees.filter((f) => f.student_id === student.id).map((f) => billFor(data, f)).sort((a, b) => b.fee.month.localeCompare(a.fee.month))

export const unpaid = (bills: Bill[]) => bills.filter((b) => b.left > 0)
export const totalLeft = (bills: Bill[]) => cents(unpaid(bills).reduce((total, b) => total + b.left, 0))

export const billStatus = (b: Bill) => (b.left <= 0 ? 'Paid' : b.late ? 'Late' : b.paid > 0 ? 'Part paid' : 'Not paid')

/** A message the teacher can paste into WhatsApp. */
export function feeReminder(student: Student, bills: Bill[]) {
  const owed = unpaid(bills).reverse()
  return [
    `Hello! This is a reminder from ${TUITION_NAME} about ${student.first_name}'s fees.`,
    ...owed.map((b) => `${monthName(b.fee.month)}: ${money(b.left)} left to pay${b.paid > 0 ? ` (${money(b.paid)} received)` : ''}, due ${dayName(b.fee.due_on)}.`),
    owed.length > 1 && `Total: ${money(totalLeft(bills))}.`,
    'Thank you!',
  ].filter(Boolean).join('\n')
}
