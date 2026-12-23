// Carries a flight from the results page to the claim form in the address bar.
// Only flight facts go here, never the passenger's name or booking reference.
const KEYS = {
  flight: 'flight', date: 'date', airline: 'airline', airlineName: 'an', origin: 'origin', dest: 'dest',
  delay: 'delay', arrivalDelay: 'ad', scheduled: 'st', originCountry: 'oc', destCountry: 'dc', km: 'km',
}

export const claimUrl = (flightData, type, date, km) => {
  const flight = {
    flight: flightData.flight?.iata, date: date || flightData.departure?.scheduled?.slice(0, 10), airline: flightData.airline?.iata, airlineName: flightData.airline?.name,
    origin: flightData.departure?.iata, dest: flightData.arrival?.iata,
    delay: flightData.delay_minutes || 0, arrivalDelay: flightData.arrival_delay_minutes, scheduled: flightData.departure?.scheduled,
    originCountry: flightData.departure?.country, destCountry: flightData.arrival?.country, km,
  }
  const params = new URLSearchParams({ type })
  for (const [name, key] of Object.entries(KEYS)) if (flight[name] != null && flight[name] !== '') params.set(key, String(flight[name]))
  return `/claim/new?${params}`
}

export const flightFromParams = (params) => {
  const flight = Object.fromEntries(Object.entries(KEYS).map(([name, key]) => [name, params.get(key) ?? '']))
  return { ...flight, delay: Number(flight.delay) || 0 }
}

/** The shape calculateRights expects. */
export const toFlightData = f => ({
  departure: { iata: f.origin, country: f.originCountry || undefined, scheduled: f.scheduled || undefined },
  arrival: { iata: f.dest, country: f.destCountry || undefined },
  airline: { iata: f.airline },
  delay_minutes: f.delay,
  arrival_delay_minutes: f.arrivalDelay === '' || f.arrivalDelay == null ? null : Number(f.arrivalDelay),
  ...(f.km ? { distance_km: Number(f.km) } : {}),
})
