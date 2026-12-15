const monthDay = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' })

/** 'YYYY-MM-DD' -> a local Date at noon (noon keeps DST shifts off the day). */
export function keyToDate(key) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

/** 'Mar 1 – Mar 31, 2026', 'Dec 28, 2025 – Jan 4, 2026', or one day. */
export function formatDateRange(from, to) {
  if (!from) return ''
  const end = to || from
  const startDate = keyToDate(from)
  const endDate = keyToDate(end)
  if (from === end) return `${monthDay.format(startDate)}, ${startDate.getFullYear()}`
  if (startDate.getFullYear() === endDate.getFullYear()) {
    return `${monthDay.format(startDate)} – ${monthDay.format(endDate)}, ${endDate.getFullYear()}`
  }
  return `${monthDay.format(startDate)}, ${startDate.getFullYear()} – ${monthDay.format(endDate)}, ${endDate.getFullYear()}`
}

/** Quick picks shared by the Sales & Expenses period control and its URL parsing. */
export const PERIOD_PRESETS = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'this-month', label: 'This month' },
  { value: 'quarter', label: 'This quarter' },
  { value: 'this-year', label: 'This year' },
]
