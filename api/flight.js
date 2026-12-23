import { fromAnotherSite, tooMany } from './_lib.js'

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
  // A search by date also returns flights that only arrive that day. Another day's
  // flight would give the wrong delay, so it is better to find nothing.
  const f = date ? flights.find(x => x.departure?.scheduledTime?.local?.startsWith(date)) : flights[0]
  if (!f) return null
  const depDelay = minutesLate(f.departure)
  const side = m => ({ airport: m?.airport?.name, iata: m?.airport?.iata, country: m?.airport?.countryCode?.toUpperCase(), lat: m?.airport?.location?.lat, lon: m?.airport?.location?.lon, scheduled: isoTime(m?.scheduledTime), actual: isoTime(actualTime(m)) })
  const number = (f.number || '').replace(/\s/g, '')
  return {
    flight:        { iata: number, number: number.slice(2) },
    airline:       { name: f.airline?.name, iata: f.airline?.iata },
    departure:     { ...side(f.departure), delay: depDelay },
    arrival:       side(f.arrival),
    flight_status: AERODATABOX_STATUS[f.status] || 'scheduled',
    delay_minutes: depDelay ?? minutesLate(f.arrival) ?? 0,
    // EU and UK rules look at how late the flight arrived
    arrival_delay_minutes: f.status === 'Arrived' ? minutesLate(f.arrival) : null,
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
    arrival_delay_minutes: f.flight_status === 'landed' ? f.arrival?.delay ?? null : null,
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
  if (fromAnotherSite(req)) return res.status(403).json({ error: true, message: 'Not allowed' })
  if (tooMany(req, 'flight', 15)) return res.status(429).json({ error: true, code: 'unavailable', message: 'Too many searches. Please wait a minute.' })

  const { flightNumber, date } = req.query

  if (!flightNumber) {
    return res.status(400).json({ error: true, message: 'flightNumber is required' })
  }

  const num = String(flightNumber).toUpperCase().replace(/[\s-]/g, '')
  if (!/^[A-Z0-9]{3,8}$/.test(num) || (date && !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
    return res.status(400).json({ error: true, message: 'Invalid flight number or date' })
  }

  // Never invent flight details: say what went wrong and let the visitor enter them
  const fail = (status, code, message) => res.status(status).json({ error: true, code, message })

  const providers = [
    ['AeroDataBox', process.env.AERODATABOX_KEY, fetchAeroDataBox],
    ['AviationStack', process.env.AVIATIONSTACK_KEY, fetchAviationStack],
  ].filter(([, key]) => key)

  if (!providers.length) return fail(503, 'unavailable', 'No flight data key is configured')

  if (date) try {
    const supabase = await getSupabase()
    const { data: cached } = await supabase
      .from('flight_search_cache')
      .select('raw_response, expires_at')
      .eq('flight_number', num)
      .eq('flight_date', date)
      .maybeSingle()
    if (cached && new Date(cached.expires_at) > new Date()) {
      return res.status(200).json({ ...cached.raw_response, _source: 'cache' })
    }
  } catch { /* cache unavailable — fetch live */ }

  let answered = false
  for (const [name, key, fetchFlight] of providers) {
    let flight = null
    try {
      flight = await fetchFlight(num, date, key)
      answered = true
    } catch (e) {
      console.error('[ClaimAir] Flight lookup failed:', e.message)
    }
    if (!flight) continue

    flight._provider = name
    const cacheDate = date || flight.departure?.scheduled?.slice(0, 10)
    if (cacheDate) try {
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

  return answered
    ? fail(404, 'not_found', 'No matching flight found')
    : fail(503, 'unavailable', 'Flight data is temporarily unavailable')
}
