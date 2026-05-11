// ─── Airline data ─────────────────────────────────────────
export const AIRLINE_EMAILS = {
  '6E': 'customercare@goindigo.in',
  'AI': 'customerrelations@airindia.in',
  'SG': 'customercare@spicejet.com',
  'UK': 'customercare@airvistara.com',
  'QP': 'customerrelations@akasaair.com',
  'G8': 'customercare@goair.in',
  'IX': 'customerservice@airindiaexpress.in',
  'BA': 'customerrelations@ba.com',
  'EK': 'customeraffairs@emirates.com',
  'EY': 'customercare@etihad.com',
  'QR': 'customercare@qatarairways.com',
  'SQ': 'customerservice@singaporeair.com.sg',
  'LH': 'customer.relations@dlh.de',
  'AF': 'customer.relations@airfrance.fr',
  'KL': 'customercare@klm.com',
  'TK': 'customerservices@thy.com',
}

export const AIRLINE_NAMES = {
  '6E': 'IndiGo', 'AI': 'Air India', 'SG': 'SpiceJet',
  'UK': 'Vistara', 'QP': 'Akasa Air', 'G8': 'GoAir',
  'IX': 'Air India Express', 'BA': 'British Airways',
  'EK': 'Emirates', 'EY': 'Etihad Airways',
  'QR': 'Qatar Airways', 'SQ': 'Singapore Airlines',
  'LH': 'Lufthansa', 'AF': 'Air France', 'KL': 'KLM',
  'TK': 'Turkish Airlines',
}

const EU_AIRPORTS = new Set([
  'LHR','LGW','MAN','EDI','BHX','STN','LTN','BRS',
  'CDG','ORY','NCE','LYS','MRS','TLS',
  'FRA','MUC','BER','HAM','DUS','CGN','STR',
  'AMS','RTM','EIN',
  'MAD','BCN','PMI','VLC','AGP','SVQ',
  'FCO','LIN','MXP','NAP','VCE','PSA',
  'ATH','HER','SKG',
  'CPH','ARN','OSL','HEL',
  'ZRH','GVA','BSL',
  'VIE','PRG','WAW','BUD','SOF','OTP','LIS','OPO',
])

const EU_CARRIERS = new Set(['BA','LH','AF','KL','IB','FR','U2','VY','W6','EI','SK','AY','LO','OK'])

const ROUTE_DISTANCES = {
  'DEL-LHR': 6700, 'BOM-LHR': 7200, 'MAA-LHR': 8200, 'BLR-LHR': 8400,
  'DEL-CDG': 6600, 'BOM-CDG': 7050, 'DEL-FRA': 5900, 'BOM-FRA': 6400,
  'DEL-AMS': 6300, 'BOM-AMS': 6850, 'DEL-ZRH': 5900, 'BOM-ZRH': 6400,
  'DEL-VIE': 5450, 'BOM-VIE': 5900, 'DEL-ATH': 4600, 'BOM-ATH': 5100,
  'DEL-DXB': 2200, 'BOM-DXB': 1900, 'DEL-DOH': 2400, 'BOM-DOH': 2100,
  'DEL-SIN': 4150, 'BOM-SIN': 3900, 'DEL-BKK': 3000, 'BOM-BKK': 2900,
  'DEL-JFK': 11750, 'BOM-JFK': 12550, 'DEL-LAX': 13000, 'BOM-LAX': 13800,
  'DEL-NRT': 5850, 'BOM-NRT': 6740, 'DEL-SYD': 10700, 'BOM-SYD': 10100,
}

const getDistance = (origin, dest) => {
  return ROUTE_DISTANCES[`${origin}-${dest}`] || ROUTE_DISTANCES[`${dest}-${origin}`] || null
}

const isEUFlight = (originIata, destIata, airlineIata) => {
  return EU_AIRPORTS.has(originIata) || (EU_CARRIERS.has(airlineIata) && EU_AIRPORTS.has(destIata))
}

const isUSFlight = (originIata, destIata) => {
  const US = new Set(['JFK','LAX','ORD','ATL','DFW','DEN','SFO','SEA','MIA','BOS','EWR','LGA','IAD','DCA'])
  return US.has(originIata) || US.has(destIata)
}

const IN_AIRPORTS = new Set([
  'DEL','BOM','MAA','BLR','HYD','CCU','COK','AMD','PNQ','GOI',
  'JAI','LKO','ATQ','IXC','BBI','GAU','TRV','CJB','IXE','IXB',
])

const isInternational = (originIata, destIata) => {
  return !(IN_AIRPORTS.has(originIata) && IN_AIRPORTS.has(destIata))
}

export const getApplicableLaw = (originIata, destIata, airlineIata) => {
  if (isEUFlight(originIata, destIata, airlineIata)) return 'EU261'
  if (isUSFlight(originIata, destIata)) return 'US DOT'
  if (isInternational(originIata, destIata)) return 'Montreal'
  return 'DGCA'
}

export const calculateRights = (flightData, claimType) => {
  const { delay_minutes = 0, flight_status, departure = {}, arrival = {}, airline = {} } = flightData
  const originIata = departure.iata || ''
  const destIata = arrival.iata || ''
  const airlineIata = airline.iata || ''
  const isCancelled = flight_status === 'cancelled'
  const delayMins = delay_minutes || 0
  const law = getApplicableLaw(originIata, destIata, airlineIata)

  const fmtDelay = (m) => `${Math.floor(m/60)}h ${m%60}m`

  if (claimType === 'baggage_damage' || claimType === 'baggage_lost') {
    if (isInternational(originIata, destIata)) {
      return { eligible: true, amount: 141500, currency: 'INR', amountDisplay: '₹1,41,500', law: 'Montreal', clause: 'Montreal Convention 1999, Articles 17–22', explanation: 'For international flights, the Montreal Convention entitles you to compensation up to SDR 1,288 (~USD 1,700 / ₹1,41,500) for lost or damaged baggage.', claimWindowDays: claimType === 'baggage_damage' ? 7 : 21 }
    }
    return { eligible: true, amount: 3000, currency: 'INR', amountDisplay: '₹3,000', law: 'DGCA', clause: 'DGCA CAR Section 3, Series M Part IV', explanation: 'For domestic flights, DGCA allows up to ₹3,000 compensation for lost or damaged baggage.', claimWindowDays: 7 }
  }

  if (claimType === 'denied_boarding') {
    if (law === 'EU261') {
      const dist = getDistance(originIata, destIata)
      const amount = dist && dist < 1500 ? 250 : dist && dist <= 3500 ? 400 : 600
      return { eligible: true, amount, currency: 'EUR', amountDisplay: `€${amount}`, law: 'EU261', clause: 'EU Regulation 261/2004, Article 7', explanation: `EU Regulation 261/2004 entitles you to €${amount} for denied boarding due to overbooking.` }
    }
    if (law === 'US DOT') {
      return { eligible: true, amount: 1550, currency: 'USD', amountDisplay: '$1,550', law: 'US DOT', clause: '14 CFR Part 250', explanation: 'US DOT entitles you to up to 400% of your one-way fare (max $1,550) for involuntary denied boarding.' }
    }
    return { eligible: true, amount: 10000, currency: 'INR', amountDisplay: '₹10,000–₹20,000', law: 'DGCA', clause: 'DGCA CAR Section 3, Series M Part IV', explanation: 'DGCA entitles you to 200% of one-way fare (min ₹10,000, max ₹20,000) for overbooking.' }
  }

  if (claimType === 'delay') {
    if (!isCancelled && delayMins < 120) {
      return { eligible: false, amount: 0, currency: 'INR', amountDisplay: '₹0', law, clause: '', explanation: `Your flight was delayed by ${fmtDelay(delayMins)}. Compensation requires at least a 2-hour delay for domestic and 3-hour delay for international flights.` }
    }
    if (law === 'EU261') {
      if (delayMins < 180) return { eligible: false, amount: 0, currency: 'EUR', amountDisplay: '€0', law, clause: 'EU Regulation 261/2004, Article 7', explanation: 'EU261 requires an arrival delay of at least 3 hours.' }
      const dist = getDistance(originIata, destIata)
      const amount = dist && dist < 1500 ? 250 : dist && dist <= 3500 ? 400 : 600
      return { eligible: true, amount, currency: 'EUR', amountDisplay: `€${amount}`, law: 'EU261', clause: 'EU Regulation 261/2004, Article 7', explanation: `Delayed by ${fmtDelay(delayMins)}. EU Regulation 261/2004 entitles you to €${amount} based on your flight distance.` }
    }
    if (law === 'US DOT') {
      return { eligible: true, amount: 800, currency: 'USD', amountDisplay: '$800', law: 'US DOT', clause: '14 CFR Part 250', explanation: 'US DOT may entitle you to compensation for significant delays.' }
    }
    const amount = delayMins >= 180 ? 10000 : 5000
    return { eligible: true, amount, currency: 'INR', amountDisplay: `₹${amount.toLocaleString('en-IN')}`, law: 'DGCA', clause: 'DGCA CAR Section 3, Series M Part IV', explanation: `Delayed by ${fmtDelay(delayMins)}. DGCA entitles you to ₹${amount.toLocaleString('en-IN')} compensation${delayMins >= 180 ? ', plus meals and hotel if overnight' : ''}.` }
  }

  if (claimType === 'cancellation') {
    if (law === 'EU261') {
      const dist = getDistance(originIata, destIata)
      const amount = dist && dist < 1500 ? 250 : dist && dist <= 3500 ? 400 : 600
      return { eligible: true, amount, currency: 'EUR', amountDisplay: `€${amount}`, law: 'EU261', clause: 'EU Regulation 261/2004, Articles 5 & 7', explanation: `EU Regulation 261/2004 entitles you to €${amount} plus a full refund or rerouting for flight cancellation.` }
    }
    return { eligible: true, amount: 10000, currency: 'INR', amountDisplay: '₹10,000 + Full Refund', law: 'DGCA', clause: 'DGCA CAR Section 3, Series M Part IV', explanation: 'DGCA requires the airline to provide a full refund plus ₹10,000 compensation for cancellation with less than 2 weeks notice.' }
  }

  if (claimType === 'missed_connection') {
    if (law === 'EU261') {
      return { eligible: true, amount: 600, currency: 'EUR', amountDisplay: '€250–€600', law: 'EU261', clause: 'EU Regulation 261/2004, Article 7', explanation: 'If your missed connection was caused by a delay on a previous EU flight in the same booking, EU261 compensation applies.' }
    }
    return { eligible: true, amount: 10000, currency: 'INR', amountDisplay: '₹10,000+', law: 'DGCA', clause: 'DGCA CAR Section 3, Series M Part IV', explanation: 'If your missed connection was caused by a delay on a previous domestic sector under the same booking, DGCA rules apply.' }
  }

  return { eligible: false, amount: 0, currency: 'INR', amountDisplay: '₹0', law: 'DGCA', clause: '', explanation: 'Unable to determine eligibility. Please verify your claim details.' }
}

export const getAirlineEmail = (iata) => AIRLINE_EMAILS[iata] || null
export const getAirlineName = (iata) => AIRLINE_NAMES[iata] || iata || 'Airline'
export const formatCurrency = (amount, currency) => {
  if (currency === 'EUR') return `€${Number(amount).toLocaleString()}`
  if (currency === 'USD') return `$${Number(amount).toLocaleString()}`
  return `₹${Number(amount).toLocaleString('en-IN')}`
}

export const CLAIM_TYPE_LABELS = {
  delay: 'Flight Delay',
  cancellation: 'Cancellation',
  baggage_damage: 'Baggage Damage',
  baggage_lost: 'Baggage Lost / Missing',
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
