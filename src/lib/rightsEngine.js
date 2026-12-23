import { locate, distanceKm } from './airports.js'

// Works out which passenger rule applies and what it gives. Every amount below comes
// from the rule named beside it. Where a rule gives no fixed cash, the amount is 0 and
// `entitlements` says what the passenger can ask for instead.

// ─── Airlines ─────────────────────────────────────────────
// Only addresses confirmed on the airline's own website. For any other airline the
// app asks the visitor to look the address up, because a wrong one would send
// their personal details to a stranger.
const AIRLINE_EMAILS = {
  '6E': 'customer.experience@goindigo.in',
  AI: 'nodalofficer@airindia.com',
  IX: 'nodal@airindiaexpress.com',
}

const AIRLINE_NAMES = {
  '6E': 'IndiGo', AI: 'Air India', IX: 'Air India Express', SG: 'SpiceJet', QP: 'Akasa Air',
  BA: 'British Airways', VS: 'Virgin Atlantic', LH: 'Lufthansa', AF: 'Air France', KL: 'KLM',
  LX: 'SWISS', OS: 'Austrian Airlines', SN: 'Brussels Airlines', EI: 'Aer Lingus', IB: 'Iberia',
  FR: 'Ryanair', U2: 'easyJet', W6: 'Wizz Air', AY: 'Finnair', SK: 'SAS', LO: 'LOT Polish Airlines',
  TP: 'TAP Air Portugal', A3: 'Aegean Airlines', AZ: 'ITA Airways',
  EK: 'Emirates', EY: 'Etihad Airways', QR: 'Qatar Airways', SQ: 'Singapore Airlines', TK: 'Turkish Airlines',
  AA: 'American Airlines', DL: 'Delta Air Lines', UA: 'United Airlines',
}

const EU_COUNTRIES = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT',
  'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  'IS', 'NO', 'LI', 'CH', // EU261 also applies here
])
const EU_CARRIERS = new Set([
  'LH', 'EW', 'DE', 'X3', 'AF', 'TO', 'KL', 'HV', 'OS', 'LX', 'WK', 'SN', 'EI', 'FR', 'IB', 'I2', 'VY', 'UX',
  'TP', 'AZ', 'A3', 'AY', 'SK', 'DY', 'FI', 'LO', 'W6', 'BT', 'RO', 'OU', 'FB', 'KM', 'EC', 'U2',
])
const UK_CARRIERS = new Set(['BA', 'VS', 'LS', 'BY', 'LM', 'U2'])

const hours = m => `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`
const inr = n => `₹${Number(n).toLocaleString('en-IN')}`

// ─── Which rule applies ───────────────────────────────────
const isBaggage = type => type === 'baggage_damage' || type === 'baggage_lost'

export const getApplicableLaw = (departure = {}, arrival = {}, airlineIata = '', claimType = 'delay') => {
  const from = locate(departure).country
  const to = locate(arrival).country
  if (!from || !to) return null

  const domesticIndia = from === 'IN' && to === 'IN'
  if (isBaggage(claimType)) return domesticIndia ? 'DGCA' : from === to ? null : 'Montreal'

  if (EU_COUNTRIES.has(from)) return 'EU261'
  if (from === 'GB') return 'UK261'
  if (EU_COUNTRIES.has(to) && EU_CARRIERS.has(airlineIata)) return 'EU261'
  if (EU_COUNTRIES.has(to) && UK_CARRIERS.has(airlineIata)) return 'UK261'
  if (to === 'GB' && (UK_CARRIERS.has(airlineIata) || EU_CARRIERS.has(airlineIata))) return 'UK261'

  // US oversale compensation only covers passengers bumped at a US airport
  if (from === 'US' && (claimType === 'denied_boarding' || to === 'US')) return 'DOT'
  if (from === 'IN' || to === 'IN') return 'DGCA'
  if (from === 'US' || to === 'US') return claimType === 'denied_boarding' ? 'Montreal' : 'DOT'
  return from === to ? null : 'Montreal'
}

/** The rule as it should be cited for this kind of claim. */
export const clauseFor = (law, claimType) => {
  if (law === 'DGCA') {
    const car = 'DGCA CAR Section 3, Series M, Part IV'
    if (isBaggage(claimType)) return 'Carriage by Air Act, 1972 (domestic baggage liability)'
    if (claimType === 'denied_boarding') return `${car}, para 3.2.2`
    if (claimType === 'delay') return `${car}, para 3.4`
    return `${car}, para 3.3.2`
  }
  if (law === 'EU261') return `Regulation (EC) No 261/2004, ${claimType === 'cancellation' ? 'Articles 5 and 7' : claimType === 'denied_boarding' ? 'Articles 4 and 7' : 'Article 7'}`
  if (law === 'UK261') return 'UK Regulation 261/2004 (UK261)'
  if (law === 'DOT') return claimType === 'denied_boarding' ? 'US DOT rule 14 CFR Part 250' : 'US DOT refund rule 14 CFR Part 260'
  if (law === 'Montreal') return isBaggage(claimType) ? 'Montreal Convention 1999, Articles 17 and 22(2)' : 'Montreal Convention 1999, Article 19'
  return ''
}

export const LAW_LABELS = {
  DGCA: 'DGCA (India)', EU261: 'EU261', UK261: 'UK261', DOT: 'US DOT', Montreal: 'Montreal Convention',
}

export const LAW_SOURCES = {
  DGCA: 'https://www.dgca.gov.in/digigov-portal/Upload?flag=iframeAttachView&attachId=we1PSlOuQhYdHcwKKrm7ew%3D%3D',
  EU261: 'https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_en.htm',
  UK261: 'https://www.caa.co.uk/air-passengers/travel-problems-and-rights/delays-and-cancellations/delays/',
  DOT: 'https://www.transportation.gov/airconsumer',
  Montreal: 'https://otc-cta.gc.ca/eng/node/572828',
}

// ─── Amounts ──────────────────────────────────────────────
// Reasons the rules treat as outside the airline's control
const OUTSIDE_CONTROL = new Set(['weather', 'atc', 'security_risk'])

// India's cancellation amounts depend on block time (gate to gate). It isn't in the
// flight data, so estimate it from distance: 750 km/h plus 30 minutes.
export const estimateBlockMinutes = km => (km == null ? null : Math.round((km / 750) * 60 + 30))

const dgcaCancellationCap = block => (block == null ? 10000 : block <= 60 ? 5000 : block <= 120 ? 7500 : 10000)

function europeanAmount(law, km, intraEU, lateMinutes) {
  const [short, medium, long, longReduced] = law === 'UK261' ? [220, 350, 520, 260] : [250, 400, 600, 300]
  if (km == null) return null
  if (km <= 1500) return short
  if (km <= 3500 || (law === 'EU261' && intraEU)) return medium
  return lateMinutes >= 180 && lateMinutes < 240 ? longReduced : long
}

/**
 * @param flightData { departure, arrival, airline, flight_status, delay_minutes, arrival_delay_minutes? }
 * @param claimType  delay | cancellation | denied_boarding | missed_connection | baggage_damage | baggage_lost
 * @param answers    what the passenger has told us (all optional):
 *   notice 'under24h' | 'under14d' | 'over14d', reason, altFlight bool, altHours, fare (₹),
 *   arrivalLateHours, estimatedValue (₹)
 * @returns `cash` says how firm the amount is: 'exact', 'upTo' (a maximum, because we don't
 *   know the fare), 'byRule' (due, but we can't work out the figure) or 'none'
 */
export const calculateRights = (flightData, claimType, answers = {}) => {
  const { departure = {}, arrival = {}, airline = {} } = flightData
  const law = getApplicableLaw(departure, arrival, airline.iata || '', claimType)
  const km = flightData.distance_km ?? distanceKm(departure, arrival)
  const from = locate(departure).country
  const to = locate(arrival).country
  const domestic = from != null && from === to
  const delay = flightData.delay_minutes || 0
  const arrivalLate = answers.arrivalLateHours !== undefined && answers.arrivalLateHours !== ''
    ? Math.round(Number(answers.arrivalLateHours) * 60)
    // For a missed connection this flight's own arrival says nothing about the final one
    : claimType === 'missed_connection' ? null : flightData.arrival_delay_minutes ?? null
  const outsideControl = OUTSIDE_CONTROL.has(answers.reason)
  const fare = Number(answers.fare) || 0

  const currency = { EU261: 'EUR', UK261: 'GBP', DOT: 'USD' }[law] || 'INR'
  const base = {
    law, currency, clause: clauseFor(law, claimType), source: LAW_SOURCES[law] || null, distanceKm: km,
    eligible: true, amount: 0, cash: 'none', amountDisplay: '', entitlements: [], conditions: [],
  }
  const result = extra => ({ ...base, ...(extra.amount ? { cash: 'exact' } : {}), ...extra })
  const none = (explanation, extra = {}) => result({ eligible: false, explanation, ...extra })

  if (!law) {
    return none(from && to
      ? 'ClaimAir covers flights to, from or within India, the EU, the UK and the US, and international flights under the Montreal Convention. This domestic flight follows local rules we don\'t cover yet.'
      : 'We don\'t recognise one of these airport codes, so we can\'t tell which rule applies. Please check the codes.')
  }

  // ── Baggage: the airline owes the proven loss, up to a limit ──
  if (isBaggage(claimType)) {
    const value = Number(answers.estimatedValue) || 0
    const international = law === 'Montreal'
    return result({
      amount: value,
      amountDisplay: value ? inr(value) : international ? 'Your actual loss, up to 1,519 SDR' : 'Your actual loss',
      explanation: international
        ? 'On international flights the airline must cover your proven loss, up to 1,519 SDR per passenger (very roughly US$2,000).'
        : 'On flights within India the airline is liable for your proven loss, up to a limit set by government notification and shown in its conditions of carriage.',
      conditions: [
        'Report it at the airport and keep the Property Irregularity Report (PIR).',
        ...(international ? [
          'Complain to the airline in writing within 7 days of receiving a damaged bag, or within 21 days of getting a delayed one back.',
          'A bag counts as lost once the airline admits it, or after 21 days.',
        ] : ['Complain in writing as early as you can. Your ticket\'s conditions of carriage give the deadline.']),
        'Keep receipts or photos that show what the bag and its contents were worth.',
      ],
    })
  }

  // ── EU261 and UK261 ──
  if (law === 'EU261' || law === 'UK261') {
    const symbol = law === 'UK261' ? '£' : '€'
    const intraEU = EU_COUNTRIES.has(from) && EU_COUNTRIES.has(to)
    const lateness = arrivalLate ?? (claimType === 'delay' ? delay : null)
    const isDelay = claimType === 'delay' || claimType === 'missed_connection'
    const amount = europeanAmount(law, km, intraEU, isDelay ? lateness : null)
    const cash = {
      amount: amount ?? 0,
      cash: amount ? 'exact' : 'byRule',
      amountDisplay: amount ? `${symbol}${amount}` : law === 'UK261' ? '£220–£520' : '€250–€600',
    }
    const care = 'Meals, and a hotel if you had to stay overnight, while you waited.'
    const name = law === 'UK261' ? 'UK261' : 'EU261'

    if (claimType === 'denied_boarding' && ['document', 'security'].includes(answers.reason)) {
      return none(`${name} pays nothing when boarding was refused for a good reason, such as security or missing travel documents.`)
    }
    if (isDelay && lateness != null && lateness < 180) {
      return none(`${name} pays cash when you reach your final destination 3 hours late or more. ${claimType === 'delay' ? `This flight was ${lateness ? hours(lateness) : 'not'} late.` : 'You arrived less than 3 hours late.'}`, {
        entitlements: delay >= 120 ? ['Meals and refreshments, because the wait was 2 hours or more (longer flights need a longer wait).'] : [],
      })
    }
    if (outsideControl && claimType !== 'denied_boarding') {
      return none(`${name} pays no cash when the cause was outside the airline's control, such as bad weather or air traffic control. You keep your other rights.`, {
        entitlements: [care, 'A refund or another flight if yours was cancelled, or if it was 5 hours late or more and you chose not to travel.'],
      })
    }
    if (claimType === 'cancellation' && answers.notice === 'over14d') {
      return none(`${name} pays no cash if you were told at least 14 days before departure.`, { entitlements: ['A full refund or another flight, whichever you prefer.'] })
    }
    return result({
      ...cash,
      explanation: `${name} sets a fixed amount by distance${km ? ` (this route is about ${km.toLocaleString('en-IN')} km)` : ''}. ${{
        delay: `The flight was ${hours(lateness || 0)} late.`,
        cancellation: 'It applies when a flight is cancelled at short notice.',
        denied_boarding: 'It applies when you were refused boarding against your will.',
        missed_connection: 'It applies when a missed connection on one booking gets you there 3 hours late or more.',
      }[claimType] || ''}`,
      entitlements: [care, ...(claimType === 'cancellation' || claimType === 'denied_boarding' ? ['A full refund or another flight, whichever you prefer.'] : [])],
      conditions: [
        ...(isDelay ? ['What counts is how late you arrived at your final destination, not how late you took off.'] : []),
        ...(claimType === 'cancellation' ? ['The airline told you less than 14 days before departure.', 'It can be reduced or refused if the airline offered another flight at nearly the same time.'] : []),
        ...(claimType !== 'denied_boarding' ? ['The cause was within the airline\'s control. Bad weather and air traffic control are not.'] : ['You checked in on time with a valid booking and documents.']),
      ],
    })
  }

  // ── United States ──
  if (law === 'DOT') {
    if (claimType === 'denied_boarding') {
      if (answers.reason && answers.reason !== 'overbooking') return none('US rules pay passengers bumped from an oversold flight. They do not cover other reasons for refusing boarding.')
      return result({
        cash: 'byRule', amountDisplay: 'Up to $2,150',
        explanation: 'If you were bumped from an oversold flight at a US airport, the airline owes 200% of your one-way fare (up to $1,075) or 400% (up to $2,150), depending on how late you arrived.',
        conditions: ['You had a confirmed booking and checked in on time.', 'Nothing is due if you arrived within 1 hour of the original time.', '400% applies if you arrived more than 2 hours late on a domestic flight, or more than 4 hours late on an international one.'],
      })
    }
    const threshold = domestic ? 180 : 360
    const refund = 'A refund of the unused ticket if you chose not to travel.'
    if (claimType === 'delay' && delay < threshold) {
      return none(`US rules set no cash payment for delays. A refund is due only if the flight was at least ${threshold / 60} hours late and you chose not to travel.`)
    }
    return result({
      amountDisplay: 'Refund', entitlements: [refund],
      explanation: 'US rules set no fixed cash payment for delays or cancellations, but the airline must refund you if you decided not to travel.',
      conditions: ['You did not accept another flight or a voucher instead.'],
    })
  }

  // ── Other international flights ──
  if (law === 'Montreal') {
    if (claimType === 'delay' && delay < 60) return none('This flight had no significant delay.')
    return result({
      amountDisplay: 'Your proven costs',
      explanation: 'No fixed cash payment applies on this route. Under the Montreal Convention you can claim costs a delay caused you, such as meals, a hotel or onward travel.',
      entitlements: ['Reasonable costs you can prove with receipts.', ...(claimType === 'delay' ? [] : ['A refund or rebooking under the airline\'s conditions of carriage.'])],
      conditions: ['Nothing is due if the airline shows it took all reasonable steps to avoid the delay.'],
    })
  }

  // ── India (DGCA) ──
  const block = estimateBlockMinutes(km)
  const contactNote = 'You gave a phone number or email when you booked.'
  const controlNote = 'The cause was within the airline\'s control. Bad weather and air traffic control are not.'

  if (claimType === 'delay') {
    const mealsAfter = block == null || block <= 150 ? 120 : block <= 300 ? 180 : 240
    const scheduledHour = Number(/T(\d{2}):/.exec(departure.scheduled || '')?.[1] ?? NaN)
    const night = scheduledHour >= 20 || scheduledHour < 3
    const entitlements = []
    // Para 3.4.4: no meals or hotel when the cause was outside the airline's control
    if (delay >= mealsAfter && !outsideControl) entitlements.push(`Free meals and refreshments, because the delay passed ${mealsAfter / 60} hours.`)
    if (domestic && delay > 360) entitlements.push('Another flight within 6 hours, or a full refund, because a domestic delay passed 6 hours.')
    if ((delay > 1440 || (night && delay > 360)) && !outsideControl) entitlements.push('A free hotel room and transfers.')
    if (!entitlements.length && outsideControl && delay >= mealsAfter) {
      return none('The airline does not have to provide meals or a hotel when the cause was outside its control, such as bad weather or air traffic control.')
    }
    if (!entitlements.length) {
      return none(`${delay ? `The flight was ${hours(delay)} late.` : 'This flight had no recorded delay.'} Indian rules start at ${mealsAfter / 60} hours for a flight like this.`)
    }
    return result({
      amountDisplay: delay > 360 && domestic ? 'Refund or rebooking' : 'Meals and costs',
      explanation: `The flight was ${hours(delay)} late. Indian rules do not set a cash payment for delays${outsideControl ? '. Because the cause was outside the airline\'s control, it did not have to provide meals or a hotel either.' : ', but the airline had to look after you. If it didn\'t, you can ask for the money you spent.'}`,
      entitlements,
      conditions: outsideControl ? [] : ['You checked in on time.', 'Keep receipts for anything you paid for while waiting.', controlNote],
    })
  }

  if (claimType === 'denied_boarding') {
    if (answers.reason && answers.reason !== 'overbooking') {
      return none('The cash payment covers passengers refused boarding because the flight was overbooked. It does not cover document, security or late check-in problems.')
    }
    const late = answers.altHours !== undefined && answers.altHours !== '' ? Number(answers.altHours) : null
    if (answers.altFlight && late != null && late <= 1) {
      return none('No cash is due because the airline put you on a flight leaving within 1 hour of the original time.')
    }
    // The tier is only known once we know about the other flight, so until then show the maximum
    const known = answers.altFlight === false || late != null
    const [percent, cap] = known && answers.altFlight && late <= 24 ? [200, 10000] : [400, 20000]
    const amount = fare ? Math.min((fare * percent) / 100, cap) : cap
    const exact = known && fare > 0
    return result({
      amount, cash: exact ? 'exact' : 'upTo', amountDisplay: exact ? inr(amount) : `Up to ${inr(amount)}`,
      explanation: 'For an overbooked flight the airline owes 200% of the one-way basic fare plus fuel charge (up to ₹10,000) if your new flight left within 24 hours, or 400% (up to ₹20,000) if it left later or you took a refund.',
      entitlements: answers.altFlight === false ? ['A full refund of the ticket.'] : [],
      conditions: ['You had a confirmed booking and arrived on time.', 'You did not volunteer to give up your seat.', 'Nothing is due if the new flight left within 1 hour.'],
    })
  }

  // Cancellation, or a missed connection on the same ticket
  const missed = claimType === 'missed_connection'
  if (outsideControl) {
    return none('Indian rules give no cash when the cause was outside the airline\'s control, such as bad weather or air traffic control.', { entitlements: ['Another flight or a full refund.'] })
  }
  if (!missed && (answers.notice === 'under14d' || answers.notice === 'over14d')) {
    return none('No cash is due because the airline told you at least 24 hours before departure.', { entitlements: ['Another flight or a full refund, whichever you accept.'] })
  }
  if (answers.altFlight) {
    return none('Indian rules give you either an acceptable new flight or a refund with cash compensation, not both. You took the new flight.', { entitlements: ['Meals and refreshments while you waited at the airport.'] })
  }
  const cap = dgcaCancellationCap(block)
  const amount = fare ? Math.min(fare, cap) : cap
  return result({
    amount, cash: fare ? 'exact' : 'upTo', amountDisplay: fare ? inr(amount) : `Up to ${inr(cap)}`,
    explanation: `If the airline ${missed ? 'caused you to miss a connection on the same ticket' : 'told you less than 24 hours before departure'} and you did not accept another flight, it owes a full refund plus ${inr(cap)} or your one-way basic fare and fuel charge, whichever is less.`,
    entitlements: ['A full refund of the ticket.', 'Meals and refreshments while you waited at the airport.'],
    conditions: [missed ? 'Both flights were on the same ticket number.' : 'You were told less than 24 hours before departure.', 'You did not accept another flight.', contactNote, controlNote],
  })
}

// ─── Labels and formatting ────────────────────────────────
export const getAirlineEmail = iata => AIRLINE_EMAILS[iata] || null
export const getAirlineName = iata => AIRLINE_NAMES[iata] || iata || 'Airline'

export const formatCurrency = (amount, currency) => {
  const symbol = { EUR: '€', GBP: '£', USD: '$' }[currency]
  return symbol ? `${symbol}${Number(amount).toLocaleString('en-US')}` : inr(amount)
}

export const CLAIM_TYPE_LABELS = {
  delay: 'Flight Delay',
  cancellation: 'Cancellation',
  baggage_damage: 'Baggage Damage',
  baggage_lost: 'Baggage Lost',
  denied_boarding: 'Denied Boarding',
  missed_connection: 'Missed Connection',
}

export const formatDelay = (minutes) => {
  if (!minutes) return null
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return m + 'm'
  if (m === 0) return h + 'h'
  return h + 'h ' + m + 'm'
}
