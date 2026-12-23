import { calculateRights } from './rightsEngine.js'

// Example flights for trying the app. They are only shown when the visitor picks
// one (?sample=1) and are always labelled as samples, never used for real searches.
const LIST = [
  { flight: '6E741', from: 'BOM', to: 'DEL', airline: 'IndiGo',            delay: 0,   status: 'cancelled' },
  { flight: 'LH760', from: 'FRA', to: 'DEL', airline: 'Lufthansa',         delay: 285, status: 'delayed' },
  { flight: 'BA143', from: 'LHR', to: 'DEL', airline: 'British Airways',   delay: 260, status: 'delayed' },
  { flight: 'AI540', from: 'DEL', to: 'HYD', airline: 'Air India',         delay: 390, status: 'delayed' },
  { flight: 'IX345', from: 'CCJ', to: 'DXB', airline: 'Air India Express', delay: 0,   status: 'cancelled' },
  { flight: 'QP101', from: 'BOM', to: 'BLR', airline: 'Akasa Air',         delay: 75,  status: 'delayed' },
]

const CITY = { BOM: 'Mumbai', DEL: 'Delhi', BLR: 'Bengaluru', HYD: 'Hyderabad', CCJ: 'Kozhikode', DXB: 'Dubai', LHR: 'London Heathrow', FRA: 'Frankfurt' }

const claimType = f => (f.status === 'cancelled' ? 'cancellation' : 'delay')

export const sampleFlightUrl = f => `/flight-result?flight=${f.flight}&type=${claimType(f)}&sample=1`

const toFlight = (f) => {
  const cancelled = f.status === 'cancelled'
  const scheduled = new Date()
  scheduled.setHours(6, 30, 0, 0)
  const local = d => `${d.toLocaleDateString('en-CA')}T${d.toTimeString().slice(0, 5)}`
  return {
    flight:        { iata: f.flight, number: f.flight.slice(2) },
    airline:       { name: f.airline, iata: f.flight.slice(0, 2) },
    departure:     { airport: CITY[f.from], iata: f.from, scheduled: local(scheduled), actual: cancelled ? null : local(new Date(scheduled.getTime() + f.delay * 60000)), delay: f.delay },
    arrival:       { airport: CITY[f.to], iata: f.to },
    flight_status: cancelled ? 'cancelled' : 'landed',
    delay_minutes: f.delay,
  }
}

export const getSampleFlight = (flightNumber) => {
  const f = LIST.find(x => x.flight === flightNumber)
  return f ? toFlight(f) : null
}

export const SAMPLE_FLIGHTS = LIST.map((f) => {
  const rights = calculateRights(toFlight(f), claimType(f))
  return { ...f, worth: rights.eligible ? rights.amountDisplay : 'Nothing due' }
})
