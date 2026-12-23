// Sample claims for the demo dashboard. They live in memory only: a reload brings them back.
import { calculateRights, getAirlineName } from './rightsEngine.js'
import { claimToLetterData, generateFallbackLetter } from './letterTemplates.js'
import { localClaims } from './localClaims.js'
import { resolveUpdates } from './claimUpdates.js'
import { DAY } from './dates.js'

const ago = days => new Date(Date.now() - days * DAY).toISOString()

const make = (n, { flight, from, to, type, delay = 0, flew, sent, status, answered, answers = {}, expenses = [], bag, followUp }) => {
  const airline = flight.slice(0, 2)
  const rights = calculateRights(
    { departure: { iata: from }, arrival: { iata: to }, airline: { iata: airline }, delay_minutes: delay, arrival_delay_minutes: delay || null },
    type, { ...answers, estimatedValue: bag?.estimated_value },
  )
  const claim = {
    id: `demo-${n}`, flight_number: flight, flight_date: ago(flew).slice(0, 10), origin_iata: from, destination_iata: to,
    airline_iata: airline, airline_name: getAirlineName(airline), claim_type: type, delay_minutes: delay,
    applicable_law: rights.law, compensation_amount: rights.eligible ? rights.amount : 0, currency: rights.currency,
    pnr: `DEMO0${n}`, passenger_name: 'Demo Passenger', passenger_email: 'demo@example.com', passenger_phone: '',
    out_of_pocket_total: expenses.reduce((sum, e) => sum + e.amount, 0), notes: '',
    incident: { ...answers, cash: rights.eligible ? rights.cash : 'none', ...(followUp ? { followUpSentAt: ago(followUp) } : {}) },
    expenses: expenses.map((e, i) => ({ id: `demo-${n}-${i}`, currency: 'INR', ...e })), baggage_claims: bag ? [bag] : [], generated_letters: [],
    status, created_at: ago(flew - 1), updated_at: ago(answered ?? followUp ?? sent ?? flew - 1),
    submitted_at: sent ? ago(sent) : null, airline_response_date: answered ? ago(answered).slice(0, 10) : null,
  }
  const letter = (isEscalation, days) => ({
    id: `demo-${n}-${isEscalation ? 'follow-up' : 'letter'}`, version: 1, letter_type: isEscalation ? 'escalation' : 'initial', generated_at: ago(days),
    letter_text: generateFallbackLetter({ ...claimToLetterData(claim), isEscalation, writtenAt: ago(days) }),
  })
  claim.generated_letters = [sent && letter(false, sent), followUp && letter(true, followUp)].filter(Boolean)
  return claim
}

const samples = () => [
  make(1, { flight: '6E741', from: 'BOM', to: 'DEL', type: 'cancellation', flew: 19, sent: 16, status: 'submitted', answers: { notice: 'under24h', altFlight: false, reason: 'technical', fare: '4200', offeredMeals: false }, expenses: [{ category: 'meals', description: 'Dinner at the airport', amount: 650 }] }),
  make(2, { flight: 'BA143', from: 'LHR', to: 'DEL', type: 'delay', delay: 260, flew: 6, sent: 4, status: 'submitted', answers: { reason: 'staff' } }),
  make(3, { flight: 'AI302', from: 'DEL', to: 'SYD', type: 'baggage_damage', flew: 30, sent: 27, answered: 9, status: 'rejected', bag: { damage_type: 'damaged', bag_brand: 'Sample brand', bag_color: 'blue', estimated_value: 14500, items_damaged: 'Two wheels and the handle', pir_filed: true, pir_reference: 'DEMOPIR01' } }),
  make(4, { flight: 'LH760', from: 'FRA', to: 'DEL', type: 'delay', delay: 285, flew: 75, sent: 72, answered: 40, status: 'approved', answers: { reason: 'technical' } }),
  make(5, { flight: 'QP1101', from: 'BOM', to: 'BLR', type: 'denied_boarding', flew: 2, status: 'draft', answers: { reason: 'overbooking', altFlight: true, altHours: '5', fare: '3900' } }),
]

let claims = null
const all = () => (claims ||= samples())

export const demoClaims = {
  all,
  get: id => all().find(c => c.id === id) || null,
  update(id, updates) {
    claims = all().map(c => (c.id === id ? { ...c, ...resolveUpdates(updates, c), updated_at: new Date().toISOString() } : c))
    return demoClaims.get(id)
  },
  remove: (id) => { claims = all().filter(c => c.id !== id) },
}

export const isDemoId = id => /^demo-/.test(id || '')
/** Where a claim that isn't in an account is kept. */
export const deviceStore = id => (isDemoId(id) ? demoClaims : localClaims)
