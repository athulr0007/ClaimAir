// Reads the barcode text of a boarding pass (IATA "BCBP" format: fixed-width fields).
// The code holds the day of the year but not the year, so the closest sensible date is used.
const DAY = 86400000

const travelDate = (dayOfYear, today) => {
  if (!(dayOfYear >= 1 && dayOfYear <= 366)) return ''
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  const dates = [-1, 0, 1].map(offset => today.getFullYear() + offset)
    .map(year => ({ year, time: Date.UTC(year, 0, dayOfYear) }))
    .filter(d => new Date(d.time).getUTCFullYear() === d.year) // day 366 exists only in leap years
    .filter(d => d.time <= now + 30 * DAY)
    .sort((a, b) => Math.abs(a.time - now) - Math.abs(b.time - now))
  return dates.length ? new Date(dates[0].time).toISOString().slice(0, 10) : ''
}

const readableName = (raw) => {
  const [last = '', first = ''] = raw.trim().split('/')
  // Titles are often joined to the name. A joined MR or MS is left, because names can end that way.
  return `${first.replace(/(\s+(MR|MS|DR)|\s*(MRS|MISS|MSTR))$/i, '')} ${last}`.trim().toLowerCase().replace(/(^|[\s'-])\S/g, c => c.toUpperCase())
}

/** @returns {{name: string, legs: {flight, date, origin, dest, pnr}[]} | null} null if it isn't a boarding pass */
export const parseBoardingPass = (text, today = new Date()) => {
  if (!/^M[1-9]/.test(text || '') || text.length < 60) return null
  const legs = []
  let start = 23 // the first leg follows the format code, leg count, name and e-ticket mark
  for (let i = 0; i < Number(text[1]) && text.length >= start + 37; i++) {
    const field = (from, length) => text.slice(start + from, start + from + length).trim()
    const [pnr, origin, dest, airline, number, day] = [field(0, 7), field(7, 3), field(10, 3), field(13, 3), field(16, 5), field(21, 3)]
    if (/^[A-Z]{3}$/.test(origin) && /^[A-Z]{3}$/.test(dest) && /^[A-Z0-9]{2,3}$/.test(airline) && /^\d+[A-Z]?$/.test(number)) {
      legs.push({ flight: airline + number.replace(/^0+(?=\d)/, ''), date: travelDate(Number(day), today), origin, dest, pnr })
    }
    const extra = parseInt(text.slice(start + 35, start + 37), 16)
    if (Number.isNaN(extra)) break
    start += 37 + extra
  }
  return legs.length ? { name: readableName(text.slice(2, 22)), legs } : null
}

// The name and booking reference stay in this tab. They are never put in the address bar.
const KEY = 'claimair_scan'
export const rememberScan = (name, leg) => {
  try { sessionStorage.setItem(KEY, JSON.stringify({ name, ...leg })) } catch { /* storage is blocked: the visitor types it */ }
}
export const scanFor = (flight, date) => {
  try {
    const scan = JSON.parse(sessionStorage.getItem(KEY))
    return scan?.flight === flight && (!date || scan.date === date) ? scan : null
  } catch { return null }
}
