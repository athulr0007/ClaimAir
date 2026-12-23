import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateRights, getApplicableLaw, clauseFor } from '../src/lib/rightsEngine.js'
import { distanceKm } from '../src/lib/airports.js'

const flight = (route, airline, delay = 0, extra = {}) => {
  const [from, to] = route.split('-')
  return { departure: { iata: from }, arrival: { iata: to }, airline: { iata: airline }, delay_minutes: delay, ...extra }
}
const check = (route, airline, type, delay, answers, extra) => calculateRights(flight(route, airline, delay, extra), type, answers)
const law = (route, airline, type) => getApplicableLaw(...route.split('-').map(iata => ({ iata })), airline, type)

test('distances are close to the real great-circle values', () => {
  for (const [route, km] of [['DEL-BOM', 1140], ['DEL-LHR', 6730], ['LHR-CDG', 350], ['JFK-LHR', 5550], ['BLR-HYD', 456]]) {
    const got = distanceKm(...route.split('-').map(iata => ({ iata })))
    assert.ok(Math.abs(got - km) / km < 0.05, `${route}: ${got} km`)
  }
  assert.equal(distanceKm({ iata: 'DEL' }, { iata: 'ZZZ' }), null)
})

test('the right rule is chosen', () => {
  assert.equal(law('DEL-BOM', '6E'), 'DGCA')
  assert.equal(law('DEL-LHR', 'AI'), 'DGCA')
  assert.equal(law('LHR-DEL', 'AI'), 'UK261')
  assert.equal(law('DEL-LHR', 'BA'), 'UK261')
  assert.equal(law('DEL-LHR', 'VS'), 'UK261')
  assert.equal(law('DEL-FRA', 'LH'), 'EU261')
  assert.equal(law('DEL-FRA', 'AI'), 'DGCA')
  assert.equal(law('BRU-FCO', 'SN'), 'EU261')
  assert.equal(law('DUB-DEL', 'EI'), 'EU261')
  assert.equal(law('CDG-LHR', 'BA'), 'EU261')
  assert.equal(law('JFK-DEL', 'AI', 'cancellation'), 'DGCA')
  assert.equal(law('JFK-DEL', 'AI', 'denied_boarding'), 'DOT')
  assert.equal(law('DEL-JFK', 'AI', 'denied_boarding'), 'DGCA')
  assert.equal(law('JFK-LAX', 'DL'), 'DOT')
  assert.equal(law('DXB-SIN', 'EK'), 'Montreal')
  assert.equal(law('DEL-VNS', '6E', 'baggage_lost'), 'DGCA')
  assert.equal(law('DEL-DXB', '6E', 'baggage_lost'), 'Montreal')
  assert.equal(law('DEL-ZZZ', '6E'), null)
})

test('India: a delay never pays cash', () => {
  for (const delay of [0, 119, 130, 252, 400, 2000]) assert.equal(check('DEL-BOM', '6E', 'delay', delay).amount, 0)
  assert.equal(check('DEL-BOM', '6E', 'delay', 119).eligible, false)
  assert.deepEqual(check('DEL-BOM', '6E', 'delay', 130).entitlements.length, 1)
  assert.match(check('DEL-BOM', '6E', 'delay', 361).entitlements.join(), /full refund/)
  // the refund option is for domestic flights only, and longer flights need a longer wait
  assert.doesNotMatch(check('DEL-SIN', 'AI', 'delay', 361).entitlements.join(), /refund/)
  assert.equal(check('DEL-SIN', 'AI', 'delay', 200).eligible, false)
})

test('India: hotel after 24 hours, or 6 hours for night departures', () => {
  const at = time => ({ departure: { iata: 'DEL', scheduled: `2026-12-20T${time}+05:30` } })
  assert.match(check('DEL-BOM', '6E', 'delay', 400, {}, at('21:00')).entitlements.join(), /hotel/)
  assert.match(check('DEL-BOM', '6E', 'delay', 400, {}, at('02:30')).entitlements.join(), /hotel/)
  assert.doesNotMatch(check('DEL-BOM', '6E', 'delay', 400, {}, at('10:00')).entitlements.join(), /hotel/)
  assert.match(check('DEL-BOM', '6E', 'delay', 1500, {}, at('10:00')).entitlements.join(), /hotel/)
})

test('India: cancellation cash follows flight length, fare and notice', () => {
  assert.equal(check('MAA-BLR', '6E', 'cancellation').amount, 5000)
  assert.equal(check('BLR-HYD', '6E', 'cancellation').amount, 7500)
  assert.equal(check('DEL-BOM', '6E', 'cancellation').amount, 10000)
  assert.equal(check('DEL-LHR', 'AI', 'cancellation').amount, 10000)
  assert.equal(check('DEL-BOM', '6E', 'cancellation', 0, { fare: 4200 }).amount, 4200)
  assert.equal(check('DEL-BOM', '6E', 'cancellation', 0, { fare: 15000 }).amount, 10000)
  for (const answers of [{ notice: 'under14d' }, { notice: 'over14d' }, { altFlight: true }, { reason: 'weather' }]) {
    assert.equal(check('DEL-BOM', '6E', 'cancellation', 0, answers).eligible, false, JSON.stringify(answers))
  }
  assert.equal(check('DEL-BOM', '6E', 'cancellation', 0, { notice: 'under24h', reason: 'technical' }).amount, 10000)
})

test('India: denied boarding tiers', () => {
  const denied = answers => check('DEL-BOM', '6E', 'denied_boarding', 0, answers)
  assert.equal(denied({ altFlight: true, altHours: '1' }).eligible, false)
  assert.equal(denied({ altFlight: true, altHours: '5' }).amount, 10000)
  assert.equal(denied({ altFlight: true, altHours: '5', fare: 3000 }).amount, 6000)
  assert.equal(denied({ altFlight: true, altHours: '30', fare: 3000 }).amount, 12000)
  assert.equal(denied({ altFlight: false, fare: 9000 }).amount, 20000)
  assert.equal(denied({ reason: 'document' }).eligible, false)
  assert.equal(denied().amountDisplay, 'Up to ₹20,000')
})

test('EU261 amounts by distance', () => {
  assert.equal(check('CDG-FRA', 'LH', 'delay', 200).amount, 250)
  assert.equal(check('CDG-ATH', 'AF', 'delay', 200).amount, 400)
  assert.equal(check('FRA-TFS', 'LH', 'delay', 300).amount, 400)
  assert.equal(check('FRA-DEL', 'LH', 'delay', 300).amount, 600)
  assert.equal(check('FRA-DEL', 'LH', 'delay', 200).amount, 300)
  assert.equal(check('FRA-DEL', 'LH', 'cancellation').amount, 600)
  assert.equal(check('FRA-DEL', 'LH', 'delay', 179).eligible, false)
})

test('EU261 looks at arrival delay, notice and cause', () => {
  assert.equal(check('FRA-DEL', 'LH', 'delay', 300, {}, { arrival_delay_minutes: 100 }).eligible, false)
  assert.equal(check('FRA-DEL', 'LH', 'delay', 100, {}, { arrival_delay_minutes: 300 }).amount, 600)
  assert.equal(check('FRA-DEL', 'LH', 'cancellation', 0, { notice: 'over14d' }).eligible, false)
  assert.equal(check('FRA-DEL', 'LH', 'cancellation', 0, { reason: 'atc' }).eligible, false)
  assert.equal(check('FRA-DEL', 'LH', 'missed_connection', 0, { arrivalLateHours: '2' }).eligible, false)
  assert.equal(check('FRA-DEL', 'LH', 'missed_connection', 0, { arrivalLateHours: '5' }).amount, 600)
})

test('UK261 pays in pounds', () => {
  const r = check('LHR-DEL', 'BA', 'delay', 300)
  assert.deepEqual([r.law, r.currency, r.amount], ['UK261', 'GBP', 520])
  assert.equal(check('LHR-DEL', 'BA', 'delay', 200).amount, 260)
  assert.equal(check('LHR-CDG', 'BA', 'delay', 200).amount, 220)
})

test('refused boarding for documents or security pays nothing under any rule', () => {
  for (const [route, airline] of [['FRA-DEL', 'LH'], ['LHR-DEL', 'BA'], ['JFK-DEL', 'AI'], ['DEL-BOM', '6E']]) {
    for (const reason of ['document', 'security']) assert.equal(check(route, airline, 'denied_boarding', 0, { reason }).eligible, false, `${route} ${reason}`)
    assert.equal(check(route, airline, 'denied_boarding', 0, { reason: 'overbooking' }).eligible, true, route)
  }
})

test('India: bad weather removes meals and hotel but not the refund choice', () => {
  assert.equal(check('DEL-BOM', '6E', 'delay', 180, { reason: 'atc' }).eligible, false)
  const long = check('DEL-BOM', '6E', 'delay', 1500, { reason: 'weather' })
  assert.equal(long.entitlements.length, 1)
  assert.match(long.entitlements[0], /full refund/)
})

test('a missed connection is not judged on the first flight', () => {
  assert.equal(check('FRA-DEL', 'LH', 'missed_connection', 0, {}, { arrival_delay_minutes: 60 }).amount, 600)
})

test('an amount is only exact when we know the fare', () => {
  assert.equal(check('DEL-BOM', '6E', 'cancellation').cash, 'upTo')
  assert.equal(check('DEL-BOM', '6E', 'cancellation', 0, { fare: 4000 }).cash, 'exact')
  assert.equal(check('DEL-BOM', '6E', 'denied_boarding').cash, 'upTo')
  assert.equal(check('JFK-LAX', 'DL', 'denied_boarding').cash, 'byRule')
  assert.equal(check('FRA-DEL', 'LH', 'delay', 300).cash, 'exact')
  assert.equal(check('DEL-BOM', '6E', 'delay', 400).cash, 'none')
})

test('US: refunds, not delay cash', () => {
  assert.equal(check('JFK-LAX', 'DL', 'delay', 200).amount, 0)
  assert.equal(check('JFK-LAX', 'DL', 'delay', 170).eligible, false)
  assert.equal(check('JFK-LAX', 'DL', 'denied_boarding').amountDisplay, 'Up to $2,150')
})

test('baggage claims the real loss, not the maximum', () => {
  assert.equal(check('DEL-DXB', 'EK', 'baggage_lost').amount, 0)
  assert.equal(check('DEL-DXB', 'EK', 'baggage_lost', 0, { estimatedValue: '18000' }).amount, 18000)
})

test('countries sent with live flight data work for airports not in the list', () => {
  const r = calculateRights({
    departure: { iata: 'XQX', country: 'DE', lat: 50, lon: 8 }, arrival: { iata: 'DEL' }, airline: { iata: 'LH' }, delay_minutes: 300,
  }, 'delay')
  assert.deepEqual([r.law, r.amount], ['EU261', 600])
})

test('every rule has a citation for every claim type', () => {
  for (const l of ['DGCA', 'EU261', 'UK261', 'DOT', 'Montreal']) {
    for (const t of ['delay', 'cancellation', 'denied_boarding', 'missed_connection', 'baggage_damage']) assert.ok(clauseFor(l, t))
  }
})
