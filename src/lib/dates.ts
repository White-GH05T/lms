/** Days are stored as YYYY-MM-DD in the family's own time zone. */
export const dayString = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function addDays(days: number) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return dayString(d)
}

export const isLate = (day: string) => day < addDays(0)

export function dayName(day: string) {
  if (day === addDays(0)) return 'today'
  if (day === addDays(1)) return 'tomorrow'
  if (day === addDays(-1)) return 'yesterday'
  const d = new Date(`${day}T12:00`)
  const near = day > addDays(-7) && day < addDays(7)
  return d.toLocaleDateString('en-GB', near ? { weekday: 'long' } : { day: 'numeric', month: 'long' })
}
