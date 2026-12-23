export const DAY = 86400000

const isDayOnly = value => /^\d{4}-\d{2}-\d{2}$/.test(value)

/** "23 Dec 2026". A date without a time (like a flight date) is the same day everywhere. */
export const formatDay = value => (value
  ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', ...(isDayOnly(value) ? { timeZone: 'UTC' } : {}) })
  : '')

export const addDays = (value, days) => {
  const date = new Date(value)
  date.setDate(date.getDate() + days)
  return date
}

/** Counts calendar days, so something done in the evening is a day old the next morning. */
export const daysSince = (value, now = new Date()) => {
  const midnight = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  return Math.round((midnight(now) - midnight(new Date(value))) / DAY)
}
