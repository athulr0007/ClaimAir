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

function normaliseAviationStackResponse(apiData) {
  if (!apiData?.data?.[0]) return null
  const f = apiData.data[0]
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

export default async function handler(req, res) {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    return res.status(200).end()
  }

  res.setHeader('Access-Control-Allow-Origin', '*')

  const { flightNumber, date } = req.query

  if (!flightNumber) {
    return res.status(400).json({ error: true, message: 'flightNumber is required' })
  }

  const num = flightNumber.toUpperCase().replace(/\s/g, '')

  // No API key — return mock
  const apiKey = process.env.AVIATIONSTACK_KEY
  if (!apiKey) {
    const data = MOCK_FLIGHTS[num] || generateMockFlight(num)
    return res.status(200).json({ ...data, _source: 'mock' })
  }

  try {
    // Try Supabase cache first
    let cachedData = null
    try {
      const { createClient } = await import('@supabase/supabase-js')
      const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
      const { data: cached } = await supabase
        .from('flight_search_cache')
        .select('raw_response, expires_at')
        .eq('flight_number', num)
        .eq('flight_date', date || new Date().toISOString().slice(0, 10))
        .single()

      if (cached && new Date(cached.expires_at) > new Date()) {
        return res.status(200).json({ ...cached.raw_response, _source: 'cache' })
      }
    } catch { /* cache miss — fetch live */ }

    // Fetch from AviationStack
    console.log(`[ClaimAir] Fetching live flight data from AviationStack for ${num}${date ? ` on ${date}` : ''}...`)
    console.log("AVIATIONSTACK_KEY:", process.env.AVIATIONSTACK_KEY)
    const url = `http://api.aviationstack.com/v1/flights?access_key=${apiKey}&flight_iata=${num}${date ? `&flight_date=${date}` : ''}`
    const response = await fetch(url)
    if (!response.ok) throw new Error(`AviationStack error: ${response.status}`)
    const json = await response.json()

    if (json.error) throw new Error(json.error.message || 'API error')

    const normalised = normaliseAviationStackResponse(json)
    if (!normalised) {
      // Flight not found in API — return mock
      const fallback = MOCK_FLIGHTS[num] || generateMockFlight(num)
      return res.status(200).json({ ...fallback, _source: 'mock_not_found' })
    }

    // Store in cache
    try {
      const { createClient } = await import('@supabase/supabase-js')
      const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
      await supabase.from('flight_search_cache').upsert({
        flight_number: num,
        flight_date:   date || new Date().toISOString().slice(0, 10),
        raw_response:  normalised,
        delay_minutes: normalised.delay_minutes,
        status:        normalised.flight_status,
        cached_at:     new Date().toISOString(),
        expires_at:    new Date(Date.now() + 6 * 3600000).toISOString(),
      }, { onConflict: 'flight_number,flight_date' })
    } catch { /* cache write failed — ok */ }

    return res.status(200).json({ ...normalised, _source: 'live' })
  } catch (e) {
    // Fallback to mock on any error
    const fallback = MOCK_FLIGHTS[num] || generateMockFlight(num)
    return res.status(200).json({ ...fallback, _source: 'mock_error', _error: e.message })
  }
}
