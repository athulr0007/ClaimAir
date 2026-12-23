import test from 'node:test'
import assert from 'node:assert/strict'
import { claimTimeline, complaintBody, complaintText, reminderIcs } from '../src/lib/timeline.js'
import { demoClaims, isDemoId } from '../src/lib/demoClaims.js'
import { markedSent, splitIncident } from '../src/lib/claimUpdates.js'
import { formatDay } from '../src/lib/dates.js'

const now = new Date('2026-12-23T12:00:00Z')
const base = {
  id: 'c1', flight_number: '6E741', flight_date: '2026-12-01', origin_iata: 'BOM', destination_iata: 'DEL', airline_iata: '6E', claim_type: 'cancellation',
  applicable_law: 'DGCA', compensation_amount: 4200, currency: 'INR', pnr: 'ABC123', passenger_name: 'Test Passenger', incident: { cash: 'exact', altFlight: false },
  status: 'draft', created_at: '2026-12-02T10:00:00Z', generated_letters: [], expenses: [],
}
const letters = [{ letter_type: 'initial', generated_at: '2026-12-02T11:00:00Z' }]
const next = claim => claimTimeline({ ...base, ...claim }, now).filter(s => s.state === 'next').map(s => s.key)

test('there is always one clear next step, or a wait', () => {
  assert.deepEqual(next({}), ['letter'])
  assert.deepEqual(next({ generated_letters: letters }), ['sent'])
  const sent = { generated_letters: letters, status: 'submitted' }
  assert.deepEqual(next({ ...sent, submitted_at: '2026-12-20T10:00:00Z' }), [])
  assert.deepEqual(next({ ...sent, submitted_at: '2026-12-03T10:00:00Z' }), ['followUp'])
  assert.deepEqual(next({ ...sent, submitted_at: '2026-12-03T10:00:00Z', status: 'escalated' }), ['complaint'])
  assert.deepEqual(next({ ...sent, submitted_at: '2026-12-03T10:00:00Z', status: 'rejected' }), ['complaint'])
  assert.deepEqual(next({ ...sent, submitted_at: '2026-12-03T10:00:00Z', status: 'approved' }), [])
})

test('complaints go to the right authority', () => {
  assert.equal(complaintBody(base).name, 'AirSewa')
  assert.match(complaintBody({ ...base, applicable_law: 'UK261' }).url, /caa\.co\.uk/)
  assert.match(complaintBody({ ...base, applicable_law: 'EU261' }).url, /europa\.eu/)
  assert.match(complaintBody({ ...base, applicable_law: 'DOT' }).url, /transportation\.gov/)
  assert.equal(complaintBody({ ...base, applicable_law: 'Montreal', origin_iata: 'DXB', destination_iata: 'SIN' }), null)
})

test('the complaint text uses only the saved facts', () => {
  const text = complaintText({ ...base, status: 'rejected', submitted_at: '2026-12-03T10:00:00Z' })
  for (const part of ['IndiGo', '6E741', 'ABC123', '3 December 2026', 'It refused my claim', '₹4,200']) assert.ok(text.includes(part), part)
  assert.doesNotMatch(text, /undefined|null|NaN/)
})

test('the calendar reminder falls 14 days after sending and leaves out private details', () => {
  const ics = reminderIcs({ ...base, submitted_at: '2026-12-10T10:00:00Z' }, now)
  assert.match(ics, /DTSTART;VALUE=DATE:20261224\r\n/)
  assert.doesNotMatch(ics, /ABC123|Test Passenger/)
  assert.ok(ics.split('\r\n').every(line => line.length <= 75))
  assert.equal(reminderIcs(base, now), null)
})

test('demo claims are complete, varied and clearly marked', () => {
  const claims = demoClaims.all()
  assert.ok(claims.every(c => isDemoId(c.id) && c.passenger_name === 'Demo Passenger' && c.applicable_law && c.airline_name))
  assert.equal(new Set(claims.map(c => c.status)).size, 4)
  assert.ok(claims.some(c => claimTimeline(c).some(s => s.key === 'followUp' && s.state === 'next')))
  for (const c of claims) for (const l of c.generated_letters) assert.doesNotMatch(l.letter_text, /undefined|null|NaN/)
})

test('claims abroad wait until the authority accepts a complaint', () => {
  const step = (applicable_law, days, status = 'escalated') => claimTimeline({
    ...base, applicable_law, status, generated_letters: letters, submitted_at: new Date(now - days * 86400000).toISOString(), incident: { followUpSentAt: now.toISOString() },
  }, now).find(s => s.key === 'complaint').state
  for (const [law, wait] of [['EU261', 62], ['UK261', 56], ['DOT', 60]]) {
    assert.equal(step(law, 15), 'waiting', law)
    assert.equal(step(law, wait), 'next', law)
    assert.equal(step(law, 15, 'rejected'), 'next', law)
  }
  assert.equal(step('DGCA', 15), 'next')
})

test('the follow-up opens on the morning of day 14, when the reminder rings', () => {
  const claim = { ...base, status: 'submitted', generated_letters: letters, submitted_at: new Date(2026, 11, 1, 18).toISOString() }
  const state = date => claimTimeline(claim, date).find(s => s.key === 'followUp').state
  assert.equal(state(new Date(2026, 11, 14, 23)), 'later')
  assert.equal(state(new Date(2026, 11, 15, 9)), 'next')
})

test('marking a follow-up as sent keeps the airline answer and the saved files', () => {
  const incident = { documents: [{ id: 'a' }] }
  assert.deepEqual(markedSent('escalation', 'T')({ status: 'approved', incident }), { status: 'approved', incident: { ...incident, followUpSentAt: 'T' } })
  assert.equal(markedSent('escalation', 'T')({ status: 'submitted', incident }).status, 'escalated')
  const refused = { ...base, status: 'rejected', submitted_at: '2026-12-01T10:00:00Z', airline_response_date: '2026-12-10', incident: { followUpSentAt: '2026-12-20T10:00:00Z' } }
  assert.deepEqual(claimTimeline(refused, now).slice(3).map(s => s.key), ['reply', 'followUp', 'complaint'])
})

test('editing answers cannot touch files or progress', () => {
  const { answers, progress } = splitIncident({ reason: 'staff', documents: [1], complaintRef: 'X' })
  assert.deepEqual([answers, progress], [{ reason: 'staff' }, { documents: [1], complaintRef: 'X' }])
})

test('two changes to a claim keep both, and plain dates do not shift', () => {
  demoClaims.update('demo-2', c => ({ incident: { ...c.incident, documents: [1] } }))
  demoClaims.update('demo-2', c => ({ incident: { ...c.incident, complaintRef: 'X' } }))
  assert.deepEqual(splitIncident(demoClaims.get('demo-2').incident).progress, { documents: [1], complaintRef: 'X' })
  assert.equal(formatDay('2026-12-23'), '23 Dec 2026')
})
