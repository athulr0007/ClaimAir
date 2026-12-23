const MOCK_FLIGHTS = {
  '6E741': { flight: { iata: '6E741', number: '741' }, airline: { name: 'IndiGo', iata: '6E' }, departure: { airport: 'Chhatrapati Shivaji Maharaj Intl', iata: 'BOM', scheduled: '2025-04-25T06:30:00+05:30', actual: '2025-04-25T10:42:00+05:30', delay: 252 }, arrival: { airport: 'Indira Gandhi Intl', iata: 'DEL', scheduled: '2025-04-25T08:45:00+05:30', actual: '2025-04-25T12:58:00+05:30' }, flight_status: 'landed', delay_minutes: 252 },
  'AI302': { flight: { iata: 'AI302', number: '302' }, airline: { name: 'Air India', iata: 'AI' }, departure: { airport: 'Indira Gandhi Intl', iata: 'DEL', scheduled: '2025-04-25T22:15:00+05:30', actual: '2025-04-25T22:15:00+05:30', delay: 0 }, arrival: { airport: 'London Heathrow', iata: 'LHR', scheduled: '2025-04-26T04:30:00+00:00', actual: '2025-04-26T04:30:00+00:00' }, flight_status: 'landed', delay_minutes: 0 },
  'SG158': { flight: { iata: 'SG158', number: '158' }, airline: { name: 'SpiceJet', iata: 'SG' }, departure: { airport: 'Kempegowda Intl', iata: 'BLR', scheduled: '2025-04-25T14:00:00+05:30', actual: null, delay: null }, arrival: { airport: 'Chennai Intl', iata: 'MAA' }, flight_status: 'cancelled', delay_minutes: 0 },
  'UK955': { flight: { iata: 'UK955', number: '955' }, airline: { name: 'Vistara', iata: 'UK' }, departure: { airport: 'Indira Gandhi Intl', iata: 'DEL', scheduled: '2025-04-25T09:00:00+05:30', actual: '2025-04-25T12:15:00+05:30', delay: 195 }, arrival: { airport: 'Rajiv Gandhi Intl', iata: 'HYD' }, flight_status: 'landed', delay_minutes: 195 },
}

function generateMockFlight(flightNumber) {
  const delay  = Math.floor(Math.random() * 240) + 30
  const iata   = flightNumber.slice(0, 2).toUpperCase()
  const names  = { '6E': 'IndiGo', 'AI': 'Air India', 'SG': 'SpiceJet', 'UK': 'Vistara', 'QP': 'Akasa Air' }
  const routes = [['BOM','DEL'],['BLR','HYD'],['DEL','MAA'],['BOM','BLR'],['CCU','BOM']]
  const route  = routes[Math.floor(Math.random() * routes.length)]
  const now    = new Date()
  const sched  = new Date(now - delay * 60000 - 2 * 3600000)
  const actual = new Date(now - 2 * 3600000)
  return {
    flight:       { iata: flightNumber, number: flightNumber.slice(2) },
    airline:      { name: names[iata] || 'Airline', iata },
    departure:    { airport: 'Origin Airport', iata: route[0], scheduled: sched.toISOString(), actual: actual.toISOString(), delay },
    arrival:      { airport: 'Destination Airport', iata: route[1], scheduled: new Date(sched.getTime() + 2 * 3600000).toISOString(), actual: new Date(actual.getTime() + 2 * 3600000).toISOString() },
    flight_status: 'landed',
    delay_minutes: delay,
  }
}

// "2026-12-20 10:30+05:30" -> "2026-12-20T10:30+05:30"
const isoTime = t => t?.local?.replace(' ', 'T') || null
const actualTime = m => m?.revisedTime || m?.runwayTime
const minutesLate = m => {
  const planned = Date.parse(m?.scheduledTime?.utc?.replace(' ', 'T'))
  const actual  = Date.parse(actualTime(m)?.utc?.replace(' ', 'T'))
  return Number.isNaN(planned) || Number.isNaN(actual) ? null : Math.max(0, Math.round((actual - planned) / 60000))
}

const AERODATABOX_STATUS = {
  Arrived: 'landed', Canceled: 'cancelled', Diverted: 'diverted',
  EnRoute: 'active', Departed: 'active', Approaching: 'active',
}

export function normaliseAeroDataBox(flights, date) {
  if (!Array.isArray(flights) || !flights.length) return null
  // A search by date also returns flights that only arrive that day
  const f = (date && flights.find(x => x.departure?.scheduledTime?.local?.startsWith(date))) || flights[0]
  const depDelay = minutesLate(f.departure)
  const side = m => ({ airport: m?.airport?.name, iata: m?.airport?.iata, scheduled: isoTime(m?.scheduledTime), actual: isoTime(actualTime(m)) })
  const number = (f.number || '').replace(/\s/g, '')
  return {
    flight:        { iata: number, number: number.slice(2) },
    airline:       { name: f.airline?.name, iata: f.airline?.iata },
    departure:     { ...side(f.departure), delay: depDelay },
    arrival:       side(f.arrival),
    flight_status: AERODATABOX_STATUS[f.status] || 'scheduled',
    delay_minutes: depDelay ?? minutesLate(f.arrival) ?? 0,
  }
}

export function normaliseAviationStack(apiData, date) {
  const rows = apiData?.data || []
  const f = date ? rows.find(x => x.flight_date === date) : rows[0]
  if (!f) return null
  const depDelay = f.departure?.delay || 0
  return {
    flight:       { iata: f.flight?.iata, number: f.flight?.number },
    airline:      { name: f.airline?.name, iata: f.airline?.iata },
    departure:    { airport: f.departure?.airport, iata: f.departure?.iata, scheduled: f.departure?.scheduled, actual: f.departure?.actual, delay: depDelay },
    arrival:      { airport: f.arrival?.airport, iata: f.arrival?.iata, scheduled: f.arrival?.scheduled, actual: f.arrival?.actual },
    flight_status: f.flight_status,
    delay_minutes: depDelay,
  }
}

// Free plan: about 200 lookups a month, dates up to a year back.
async function fetchAeroDataBox(num, date, key) {
  const response = await fetch(
    `https://aerodatabox.p.rapidapi.com/flights/number/${encodeURIComponent(num)}${date ? `/${date}` : ''}`,
    { headers: { 'x-rapidapi-key': key, 'x-rapidapi-host': 'aerodatabox.p.rapidapi.com' }, signal: AbortSignal.timeout(8000) },
  )
  if (response.status === 204 || response.status === 404) return null
  if (!response.ok) throw new Error(`AeroDataBox error: ${response.status}`)
  return normaliseAeroDataBox(await response.json(), date)
}

// The free plan rejects flight_date, so ask for the latest flights and pick the day.
async function fetchAviationStack(num, date, key) {
  const response = await fetch(
    `https://api.aviationstack.com/v1/flights?access_key=${key}&flight_iata=${encodeURIComponent(num)}`,
    { signal: AbortSignal.timeout(8000) },
  )
  if (!response.ok) throw new Error(`AviationStack error: ${response.status}`)
  const json = await response.json()
  if (json.error) throw new Error(json.error.message || 'AviationStack error')
  return normaliseAviationStack(json, date)
}

async function getSupabase() {
  const { createClient } = await import('@supabase/supabase-js')
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
}

const FINAL_STATUSES = ['landed', 'cancelled', 'diverted']

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')

  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    return res.status(200).end()
  }

  const { flightNumber, date } = req.query

  if (!flightNumber) {
    return res.status(400).json({ error: true, message: 'flightNumber is required' })
  }

  const num = String(flightNumber).toUpperCase().replace(/[\s-]/g, '')
  if (!/^[A-Z0-9]{3,8}$/.test(num) || (date && !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
    return res.status(400).json({ error: true, message: 'Invalid flight number or date' })
  }

  const demo = extra => res.status(200).json({ ...(MOCK_FLIGHTS[num] || generateMockFlight(num)), ...extra })

  const providers = [
    ['AeroDataBox', process.env.AERODATABOX_KEY, fetchAeroDataBox],
    ['AviationStack', process.env.AVIATIONSTACK_KEY, fetchAviationStack],
  ].filter(([, key]) => key)

  if (!providers.length) return demo({ _source: 'mock' })

  const cacheDate = date || new Date().toISOString().slice(0, 10)

  try {
    const supabase = await getSupabase()
    const { data: cached } = await supabase
      .from('flight_search_cache')
      .select('raw_response, expires_at')
      .eq('flight_number', num)
      .eq('flight_date', cacheDate)
      .single()
    if (cached && new Date(cached.expires_at) > new Date()) {
      return res.status(200).json({ ...cached.raw_response, _source: 'cache' })
    }
  } catch { /* cache unavailable — fetch live */ }

  let lastError = null
  for (const [name, key, fetchFlight] of providers) {
    let flight = null
    try {
      flight = await fetchFlight(num, date, key)
    } catch (e) {
      lastError = e.message
      console.error('[ClaimAir] Flight lookup failed:', e.message)
    }
    if (!flight) continue

    flight._provider = name
    try {
      const supabase = await getSupabase()
      // A finished flight won't change; one still in progress will
      const minutes = FINAL_STATUSES.includes(flight.flight_status) ? 6 * 60 : 15
      await supabase.from('flight_search_cache').upsert({
        flight_number: num,
        flight_date:   cacheDate,
        raw_response:  flight,
        delay_minutes: flight.delay_minutes,
        status:        flight.flight_status,
        cached_at:     new Date().toISOString(),
        expires_at:    new Date(Date.now() + minutes * 60000).toISOString(),
      }, { onConflict: 'flight_number,flight_date' })
    } catch { /* cache write failed — ok */ }

    return res.status(200).json({ ...flight, _source: 'live' })
  }

  return demo(lastError ? { _source: 'mock_error', _error: lastError } : { _source: 'mock_not_found' })
}
