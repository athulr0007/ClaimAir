import test from 'node:test'
import assert from 'node:assert/strict'
import { parseBoardingPass } from '../src/lib/boardingPass.js'

const leg = (pnr, from, to, airline, number, day, extra = '') =>
  pnr.padEnd(7) + from + to + airline.padEnd(3) + number.padEnd(5) + day + 'Y012A0025 1' + extra.length.toString(16).padStart(2, '0').toUpperCase() + extra
const pass = (name, ...legs) => `M${legs.length}${name.padEnd(20)}E${legs.join('')}`
const today = new Date(2026, 11, 23)

test('reads name, flight, route, date and booking reference', () => {
  const result = parseBoardingPass(pass('RAJ/ATHUL MR', leg('ABC123', 'BOM', 'DEL', '6E', '0741', '344')), today)
  assert.equal(result.name, 'Athul Raj')
  assert.deepEqual(result.legs, [{ flight: '6E741', date: '2026-12-10', origin: 'BOM', dest: 'DEL', pnr: 'ABC123' }])
})

test('the published IATA example is read correctly', () => {
  const text = 'M1DESMARAIS/LUC       EABC123 YULFRAAC 0834 326J001A0025 100'
  const { name, legs } = parseBoardingPass(text, today)
  assert.deepEqual([name, legs[0].flight, legs[0].origin, legs[0].dest, legs[0].date], ['Luc Desmarais', 'AC834', 'YUL', 'FRA', '2026-11-22'])
})

test('reads every flight of a connecting pass, even with airline data between them', () => {
  const result = parseBoardingPass(pass('SHARMA/PRIYA', leg('XYZ789', 'COK', 'BOM', 'AI', '0055', '340', '>5180 M'), leg('XYZ789', 'BOM', 'LHR', 'AI', '0131A', '341')), today)
  assert.deepEqual(result.legs.map(l => l.flight), ['AI55', 'AI131A'])
})

test('the year is the closest one that makes sense', () => {
  const dateOf = (day, now) => parseBoardingPass(pass('A/B', leg('P', 'BOM', 'DEL', '6E', '0001', day)), now).legs[0].date
  assert.equal(dateOf('360', new Date(2026, 0, 5)), '2025-12-26')
  assert.equal(dateOf('005', new Date(2026, 11, 23)), '2027-01-05')
  assert.equal(dateOf('200', new Date(2026, 0, 5)), '2025-07-19')
  assert.equal(dateOf('000', today), '')
})

test('other barcodes are not mistaken for boarding passes', () => {
  for (const text of ['', null, 'https://example.com', 'M1', 'M1' + 'x'.repeat(80)]) assert.equal(parseBoardingPass(text, today), null)
})

test('titles joined to the name are removed when that is safe', () => {
  const nameOf = name => parseBoardingPass(pass(name, leg('P', 'BOM', 'DEL', '6E', '0001', '340')), today).name
  assert.deepEqual(['SHARMA/PRIYAMRS', 'RAO/ANUMISS', 'KHAN/SAMR', 'RAJ/ATHUL MR'].map(nameOf), ['Priya Sharma', 'Anu Rao', 'Samr Khan', 'Athul Raj'])
})
