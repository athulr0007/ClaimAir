import { clauseFor, formatCurrency, formatDelay, getAirlineName } from './rightsEngine.js'
import { locate } from './airports.js'

const longDate = value => {
  const date = value ? new Date(value) : new Date()
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })
}

const REASONS = {
  weather: 'bad weather', technical: 'a technical fault', atc: 'an air traffic control restriction',
  security_risk: 'a security risk', staff: 'a staff shortage', overbooking: 'overbooking', document: 'a missing document', security: 'a security reason',
}
const DAMAGE = { damaged: 'damaged', lost: 'lost', delayed: 'delivered late', pilfered: 'opened and items taken from it' }

/** A saved claim row (from Supabase or this browser) as the facts a letter needs. */
export const claimToLetterData = (claim) => {
  const bag = claim.baggage_claims?.[0] || {}
  return {
    passengerName: claim.passenger_name || '',
    flightNumber: claim.flight_number || '',
    flightDate: claim.flight_date || '',
    origin: claim.origin_iata || '',
    destination: claim.destination_iata || '',
    claimType: claim.claim_type,
    delayMinutes: claim.delay_minutes || 0,
    pnr: claim.pnr || '',
    applicableLaw: claim.applicable_law || '',
    compensationAmount: Number(claim.compensation_amount) || 0,
    currency: claim.currency || 'INR',
    airlineIata: claim.airline_iata || '',
    airlineName: claim.airline_name || getAirlineName(claim.airline_iata),
    incident: claim.incident || {},
    expenses: (claim.expenses || []).map(e => ({ category: e.category, description: e.description, amount: Number(e.amount) || 0 })),
    baggage: {
      description: [bag.bag_color, bag.bag_brand, bag.bag_description].filter(Boolean).join(' '),
      damageType: bag.damage_type || '', pirReference: bag.pir_reference || '', items: bag.items_damaged || '',
    },
    sentDate: claim.submitted_at || '',
  }
}

/** The facts, the request and the next step. The AI letter and the template both use this. */
export const letterFacts = (d) => {
  const incident = d.incident || {}
  const baggage = d.baggage || {}
  const isBaggage = d.claimType === 'baggage_damage' || d.claimType === 'baggage_lost'
  const india = [d.origin, d.destination].some(iata => locate({ iata }).country === 'IN')
  const domestic = [d.origin, d.destination].every(iata => locate({ iata }).country === 'IN')
  const facts = []

  if (d.claimType === 'delay') facts.push(`The flight was delayed${d.delayMinutes ? ` by ${formatDelay(d.delayMinutes)}` : ''}.`)
  if (d.claimType === 'cancellation') {
    facts.push('The flight was cancelled.')
    if (incident.notice === 'under24h') facts.push('I was told less than 24 hours before departure.')
    if (incident.notice === 'under14d') facts.push('I was told between 24 hours and 14 days before departure.')
  }
  if (d.claimType === 'missed_connection') facts.push('I missed a connecting flight on the same booking because of a disruption to this flight.')
  if (d.claimType === 'denied_boarding') facts.push('I was refused boarding against my will although I held a confirmed booking.')
  if (isBaggage) {
    facts.push(`My checked bag${baggage.description ? ` (${baggage.description})` : ''} was ${DAMAGE[baggage.damageType] || (d.claimType === 'baggage_lost' ? 'lost' : 'damaged')}.`)
    if (baggage.items) facts.push(`Items affected: ${baggage.items}.`)
    if (baggage.pirReference) facts.push(`Property Irregularity Report reference: ${baggage.pirReference}.`)
  }
  if (incident.arrivalLateHours) facts.push(`I reached my final destination ${incident.arrivalLateHours} hours late.`)
  if (incident.altFlight === true) facts.push(`The airline put me on another flight${incident.altHours ? ` leaving ${incident.altHours} hours after the original time` : ''}.`)
  if (incident.altFlight === false) facts.push('I did not take another flight from the airline.')
  if (REASONS[incident.reason]) facts.push(`The reason given was ${REASONS[incident.reason]}.`)
  if (incident.offeredMeals === false) facts.push('The airline did not offer me meals or a hotel while I waited.')

  const asks = []
  if (incident.cash === 'upTo') asks.push(`the compensation set by that rule, up to ${formatCurrency(d.compensationAmount, d.currency)}`)
  else if (incident.cash === 'byRule') asks.push('the compensation set by that rule')
  else if (d.compensationAmount > 0) {
    asks.push(isBaggage
      ? `${formatCurrency(d.compensationAmount, d.currency)} for my loss`
      : `${formatCurrency(d.compensationAmount, d.currency)} in compensation`)
  } else if (isBaggage) asks.push('payment for the full value of my loss')

  const india6h = d.applicableLaw === 'DGCA' && domestic && d.claimType === 'delay' && d.delayMinutes > 360
  if (d.applicableLaw === 'DGCA' && ['cancellation', 'missed_connection'].includes(d.claimType) && incident.altFlight !== true) asks.push('a full refund of the ticket')
  else if (d.applicableLaw !== 'DOT' && ['cancellation', 'denied_boarding'].includes(d.claimType) && incident.altFlight === false) asks.push('a full refund of the ticket')
  if ((india6h || (d.applicableLaw === 'DOT' && !isBaggage && d.claimType !== 'denied_boarding')) && incident.altFlight !== true) asks.push('a full refund if I did not travel')

  const expenses = (d.expenses || []).filter(e => Number(e.amount) > 0)
  const expenseTotal = expenses.reduce((sum, e) => sum + Number(e.amount), 0)
  if (expenseTotal) asks.push(`₹${expenseTotal.toLocaleString('en-IN')} for costs I paid because of the disruption`)
  if (!asks.length) asks.push('the assistance and remedies due to me, and a written explanation of the cause')

  const escalation = {
    EU261: 'the national enforcement body for air passenger rights in the country concerned',
    UK261: 'the airline\'s approved dispute resolution body or the UK Civil Aviation Authority',
    DOT: 'the US Department of Transportation\'s Office of Aviation Consumer Protection',
  }[d.applicableLaw] || (india ? 'the AirSewa portal and, if needed, the District Consumer Disputes Redressal Commission' : 'the competent court')

  return {
    clause: clauseFor(d.applicableLaw, d.claimType),
    facts, asks, expenses, escalation,
    today: longDate(),
    flightDate: longDate(d.flightDate) || d.flightDate,
    sentDate: d.sentDate ? longDate(d.sentDate) : '',
  }
}

const joinAsks = asks => asks.length > 1 ? `${asks.slice(0, -1).join(', ')} and ${asks[asks.length - 1]}` : asks[0]
export { joinAsks }

export const letterSubject = (d, isEscalation) =>
  `${isEscalation ? 'Second request: ' : ''}Claim for flight ${d.flightNumber}, ${longDate(d.flightDate) || d.flightDate}${d.pnr ? `, PNR ${d.pnr}` : ''}`

/** True if the claim was edited after this letter was written, so the letter may be wrong. */
export const isOutOfDate = (letter, claim) =>
  !!letter && !!claim?.incident?.editedAt && new Date(claim.incident.editedAt) > new Date(letter.generated_at)

/** Used when the AI letter isn't available. */
export const generateFallbackLetter = (d) => {
  const f = letterFacts(d)
  const paragraphs = [
    `To,\nCustomer Relations Department\n${d.airlineName || 'The airline'}`,
    `Date: ${d.writtenAt ? longDate(d.writtenAt) : f.today}`,
    `Subject: ${letterSubject(d, d.isEscalation)}`,
    'Dear Sir or Madam,',
    d.isEscalation && `I wrote to you${f.sentDate ? ` on ${f.sentDate}` : ''} about this claim and have not received a satisfactory reply. This is my second request.`,
    `I was booked on flight ${d.flightNumber} from ${d.origin} to ${d.destination} on ${f.flightDate}.${d.pnr ? ` My booking reference (PNR) is ${d.pnr}.` : ''}`,
    f.facts.join(' '),
    `${f.clause ? `Under ${f.clause}, I` : 'I'} request ${joinAsks(f.asks)}.`,
    f.expenses.length && `My costs were:\n${f.expenses.map(e => `${e.description || e.category}: ₹${e.amount.toLocaleString('en-IN')}`).join('\n')}`,
    'If you believe the cause was outside your control, please tell me what it was and what you did to avoid it.',
    `Please reply within 14 days of the date of this letter. If we cannot settle this, I will take it to ${f.escalation}.`,
    `Yours faithfully,\n\n${d.passengerName}`,
  ]
  return paragraphs.filter(Boolean).join('\n\n')
}
