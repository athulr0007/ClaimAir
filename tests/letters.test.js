import test from 'node:test'
import assert from 'node:assert/strict'
import { claimToLetterData, generateFallbackLetter, isOutOfDate, letterFacts } from '../src/lib/letterTemplates.js'
import letterApi, { amountsMatch, cleanClaim, buildPrompt } from '../api/letter.js'
import deleteAccountApi from '../api/delete-account.js'

const claim = {
  flight_number: '6E741', flight_date: '2026-12-10', origin_iata: 'BOM', destination_iata: 'DEL', airline_iata: '6E',
  claim_type: 'cancellation', applicable_law: 'DGCA', compensation_amount: '4200.00', currency: 'INR', pnr: 'ABC123',
  passenger_name: 'Test Passenger', incident: { notice: 'under24h', altFlight: false, reason: 'technical' },
  expenses: [{ category: 'meals', description: 'Dinner', amount: '650.00' }],
}
const letter = (changes = {}, extra = {}) => generateFallbackLetter({ ...claimToLetterData({ ...claim, ...changes }), ...extra })

test('the letter carries the saved facts, amount and costs', () => {
  const text = letter()
  for (const part of ['IndiGo', '6E741', '10 December 2026', 'ABC123', 'para 3.3.2', '₹4,200 in compensation', 'a full refund of the ticket', 'Dinner: ₹650', 'less than 24 hours', 'AirSewa', 'Test Passenger']) {
    assert.ok(text.includes(part), part)
  }
  assert.doesNotMatch(text, /undefined|null|NaN|National Consumer/)
})

test('a delay in India asks for costs, not compensation', () => {
  const text = letter({ claim_type: 'delay', delay_minutes: 252, compensation_amount: 0, incident: { offeredMeals: false } })
  assert.match(text, /delayed by 4h 12m/)
  assert.match(text, /₹650 for costs/)
  assert.doesNotMatch(text, /in compensation/)
})

test('escalation follows the law of the claim', () => {
  assert.match(letterFacts(claimToLetterData({ ...claim, applicable_law: 'EU261' })).escalation, /enforcement body/)
  assert.match(letterFacts(claimToLetterData({ ...claim, applicable_law: 'UK261' })).escalation, /UK Civil Aviation Authority/)
  assert.match(letterFacts(claimToLetterData({ ...claim, applicable_law: 'DGCA' })).escalation, /District Consumer/)
})

test('a follow-up says when the first letter was sent', () => {
  assert.match(letter({ submitted_at: '2026-12-01T10:00:00Z' }, { isEscalation: true }), /I wrote to you on 1 December 2026/)
})

test('the API keeps only expected fields and refuses unusable claims', () => {
  assert.equal(cleanClaim(null), null)
  assert.equal(cleanClaim({ claimType: 'constructor' }), null)
  assert.equal(cleanClaim({ claimType: 'delay', passengerName: 'A' }), null)
  const cleaned = cleanClaim({ ...claimToLetterData(claim), passengerName: 'x'.repeat(500), applicableLaw: 'made up', compensationAmount: -5, extra: 'no', expenses: 'nope' })
  assert.equal(cleaned.passengerName.length, 80)
  assert.deepEqual([cleaned.applicableLaw, cleaned.compensationAmount, cleaned.extra, cleaned.expenses.length], ['', 0, undefined, 0])
  assert.match(buildPrompt(cleanClaim(claimToLetterData(claim)), false), /para 3\.3\.2/)
})

const call = async (handler, req) => {
  const res = { code: 0, body: null, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } }
  await handler({ method: 'POST', headers: { host: 'claimair.test' }, body: {}, ...req }, res)
  return res.code
}

test('the API routes turn away other sites, bad input and floods', async () => {
  assert.equal(await call(letterApi, { method: 'GET' }), 405)
  assert.equal(await call(letterApi, { headers: { host: 'claimair.test', origin: 'https://evil.test' } }), 403)
  assert.equal(await call(letterApi, {}), 400)
  assert.equal(await call(deleteAccountApi, {}), 401)
  assert.equal(await call(deleteAccountApi, { headers: { host: 'claimair.test', origin: 'https://evil.test' } }), 403)
  const flood = { headers: { host: 'claimair.test', 'x-forwarded-for': '203.0.113.9' } }
  const codes = []
  for (let i = 0; i < 9; i++) codes.push(await call(letterApi, flood))
  assert.equal(codes.at(-1), 429)
})

test('a dropped connection to the AI is retried, and a full outage says so', async (t) => {
  const realFetch = globalThis.fetch
  const realKey = process.env.GROQ_API_KEY
  process.env.GROQ_API_KEY = 'test'
  t.mock.method(console, 'error', () => {})
  t.after(() => { globalThis.fetch = realFetch; if (realKey === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = realKey })

  let calls = 0
  globalThis.fetch = async () => {
    if (++calls < 3) throw new TypeError('fetch failed')
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: 'Dear airline' } }] }) }
  }
  const body = { claimData: claimToLetterData(claim) }
  assert.equal(await call(letterApi, { body }), 200)
  assert.equal(calls, 3)

  globalThis.fetch = async () => { throw new TypeError('fetch failed') }
  assert.equal(await call(letterApi, { body }), 502)
})

test('a maximum is never demanded as a fixed sum', () => {
  const text = letter({ compensation_amount: 10000, incident: { cash: 'upTo', altFlight: false } })
  assert.match(text, /the compensation set by that rule, up to ₹10,000/)
  assert.doesNotMatch(text, /₹10,000 in compensation/)
})

test('European letters ask for the refund when no other flight was taken', () => {
  const european = { applicable_law: 'EU261', currency: 'EUR', compensation_amount: 600, origin_iata: 'FRA', airline_iata: 'LH' }
  assert.match(letter({ ...european, incident: { cash: 'exact', altFlight: false } }), /€600 in compensation, a full refund/)
  assert.doesNotMatch(letter({ ...european, incident: { cash: 'exact', altFlight: true } }), /full refund/)
})

test('AI letters may only contain amounts from the claim', () => {
  const exact = cleanClaim(claimToLetterData(claim))
  assert.ok(amountsMatch('I ask for ₹4,200 and ₹650.00, in total Rs. 4,850.', exact))
  assert.ok(!amountsMatch('I ask for ₹10,000.', exact))
  const maximum = cleanClaim(claimToLetterData({ ...claim, compensation_amount: 10000, incident: { cash: 'upTo' } }))
  assert.ok(!amountsMatch('I request ₹10,000 and ₹650.', maximum))
  assert.ok(amountsMatch('I request the compensation set by that rule and ₹650.', maximum))
  assert.doesNotMatch(buildPrompt(maximum, false), /10,000/)
})

test('a letter written before the last edit is out of date', () => {
  const edited = { incident: { editedAt: '2026-12-10T10:00:00.000Z' } }
  assert.equal(isOutOfDate({ generated_at: '2026-12-10T09:00:00+00:00' }, edited), true)
  assert.equal(isOutOfDate({ generated_at: '2026-12-10T10:00:05+00:00' }, edited), false)
  assert.equal(isOutOfDate({ generated_at: '2026-12-10T09:00:00Z' }, { incident: {} }), false)
  assert.equal(isOutOfDate(undefined, edited), false)
})
