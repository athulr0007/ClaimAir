import test from 'node:test'
import assert from 'node:assert/strict'
import { normaliseAeroDataBox, normaliseAviationStack } from '../api/flight.js'

const time = (local, utc) => ({ local, utc })

test('AeroDataBox: arrival delay, country and position are kept', () => {
  const f = normaliseAeroDataBox([{
    number: 'LH 760', status: 'Arrived', airline: { name: 'Lufthansa', iata: 'LH' },
    departure: { airport: { iata: 'FRA', name: 'Frankfurt', countryCode: 'de', location: { lat: 50.03, lon: 8.57 } }, scheduledTime: time('2026-12-10 13:00+01:00', '2026-12-10 12:00Z'), revisedTime: time('2026-12-10 13:20+01:00', '2026-12-10 12:20Z') },
    arrival: { airport: { iata: 'DEL', countryCode: 'IN' }, scheduledTime: time('2026-12-11 01:00+05:30', '2026-12-10 19:30Z'), revisedTime: time('2026-12-11 04:30+05:30', '2026-12-10 23:00Z') },
  }], '2026-12-10')
  assert.deepEqual([f.flight.iata, f.delay_minutes, f.arrival_delay_minutes, f.departure.country, f.departure.lat], ['LH760', 20, 210, 'DE', 50.03])
})

test('AeroDataBox: a flight still on its way has no arrival delay yet', () => {
  const f = normaliseAeroDataBox([{ number: 'AI 1', status: 'EnRoute', departure: {}, arrival: {} }])
  assert.equal(f.arrival_delay_minutes, null)
  assert.equal(normaliseAeroDataBox([]), null)
})

test('AviationStack: only the requested day is used', () => {
  const rows = { data: [{ flight_date: '2026-12-09', flight_status: 'landed', departure: { delay: 5 }, arrival: { delay: 0 } }] }
  assert.equal(normaliseAviationStack(rows, '2026-12-10'), null)
  assert.equal(normaliseAviationStack(rows, '2026-12-09').arrival_delay_minutes, 0)
})

test("AeroDataBox: another day's flight is never used", () => {
  const rows = [{ number: 'AI 1', departure: { scheduledTime: time('2026-12-09 23:00+05:30', '2026-12-09 17:30Z') }, arrival: {} }]
  assert.equal(normaliseAeroDataBox(rows, '2026-12-10'), null)
  assert.equal(normaliseAeroDataBox(rows, '2026-12-09').flight.iata, 'AI1')
})
