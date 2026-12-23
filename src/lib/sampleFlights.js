// Example flights for trying the app. They are only shown when the visitor picks
// one (?sample=1) and are always labelled as samples, never used for real searches.
export const SAMPLE_FLIGHTS = [
  { flight: '6E741', from: 'BOM', to: 'DEL', airline: 'IndiGo',    delay: 252, status: 'delayed',   amount: 10000 },
  { flight: 'SG402', from: 'BLR', to: 'HYD', airline: 'SpiceJet',  delay: 145, status: 'delayed',   amount: 5000  },
  { flight: 'AI302', from: 'DEL', to: 'LHR', airline: 'Air India', delay: 0,   status: 'cancelled', amount: 10000 },
  { flight: 'UK855', from: 'DEL', to: 'BOM', airline: 'Vistara',   delay: 198, status: 'delayed',   amount: 10000 },
  { flight: 'QP101', from: 'BOM', to: 'BLR', airline: 'Akasa Air', delay: 132, status: 'delayed',   amount: 5000  },
  { flight: 'G8263', from: 'MAA', to: 'DEL', airline: 'GoFirst',   delay: 0,   status: 'cancelled', amount: 10000 },
]

const CITY = { BOM: 'Mumbai', DEL: 'Delhi', BLR: 'Bengaluru', HYD: 'Hyderabad', MAA: 'Chennai', LHR: 'London Heathrow' }

export const sampleFlightUrl = (f) =>
  `/flight-result?flight=${f.flight}&type=${f.status === 'cancelled' ? 'cancellation' : 'delay'}&sample=1`

export function getSampleFlight(flightNumber) {
  const f = SAMPLE_FLIGHTS.find(x => x.flight === flightNumber)
  if (!f) return null
  const cancelled = f.status === 'cancelled'
  const scheduled = new Date()
  scheduled.setHours(6, 30, 0, 0)
  return {
    flight:        { iata: f.flight, number: f.flight.slice(2) },
    airline:       { name: f.airline, iata: f.flight.slice(0, 2) },
    departure:     { airport: CITY[f.from], iata: f.from, scheduled: scheduled.toISOString(), actual: cancelled ? null : new Date(scheduled.getTime() + f.delay * 60000).toISOString(), delay: f.delay },
    arrival:       { airport: CITY[f.to], iata: f.to },
    flight_status: cancelled ? 'cancelled' : 'landed',
    delay_minutes: f.delay,
  }
}
