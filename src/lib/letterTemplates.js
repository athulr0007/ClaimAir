const today = () => new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

const clauseMap = {
  DGCA:     'DGCA Civil Aviation Requirements (CAR), Section 3, Series M Part IV',
  EU261:    'European Union Regulation (EC) No 261/2004, Article 7',
  Montreal: 'Montreal Convention 1999, Articles 17-22',
  DOT:      '14 CFR Part 250 (US Department of Transportation)',
}

export const generateFallbackLetter = (claimData) => {
  const {
    passengerName = 'The Passenger',
    flightNumber = '',
    flightDate = '',
    origin = '',
    destination = '',
    claimType = 'delay',
    delayMinutes = 0,
    pnr = '',
    applicableLaw = 'DGCA',
    compensationAmount = 0,
    currency = 'INR',
    expenses = [],
    isEscalation = false,
    airlineName = 'Airline',
  } = claimData

  const clause = clauseMap[applicableLaw] || clauseMap['DGCA']
  const delayHours = Math.floor(delayMinutes / 60)
  const delayMins  = delayMinutes % 60
  const delayStr = delayMinutes
    ? `${delayHours > 0 ? delayHours + ' hour' + (delayHours > 1 ? 's' : '') : ''}${delayMins > 0 ? (delayHours > 0 ? ' and ' : '') + delayMins + ' minutes' : ''}`
    : ''

  const currSymbol = currency === 'INR' ? 'INR ' : currency === 'EUR' ? 'EUR ' : 'USD '
  const amountStr  = `${currSymbol}${Number(compensationAmount).toLocaleString()}`
  const expenseTotal = Array.isArray(expenses) ? expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0) : 0
  const totalClaim = expenseTotal > 0
    ? `${amountStr} in statutory compensation, plus INR ${expenseTotal.toLocaleString()} in documented out-of-pocket expenses`
    : `${amountStr} in statutory compensation`

  const escalationPara = isEscalation
    ? `\nI am writing for the second time as my previous claim has gone unanswered beyond the 14-day response period. I am now formally escalating this matter and demand immediate resolution.\n`
    : ''

  if (claimType === 'delay' || claimType === 'cancellation' || claimType === 'missed_connection') {
    const incidentDesc = claimType === 'cancellation'
      ? 'the cancellation of my flight without adequate advance notice'
      : claimType === 'missed_connection'
      ? `a missed connection caused by a delay of ${delayStr} on the above flight`
      : `an unacceptable delay of ${delayStr}`

    return `To,
Customer Relations Department
${airlineName}

Date: ${today()}

Subject: Formal Compensation Claim — Flight ${flightNumber}, ${flightDate}

Dear Sir/Madam,
${escalationPara}
I am writing to formally request compensation for ${incidentDesc} on Flight ${flightNumber}, operated on ${flightDate} from ${origin} to ${destination}.

My booking reference (PNR) is: ${pnr || 'Available on request'}

Under ${clause}, passengers are entitled to compensation when their flight is disrupted due to reasons within the airline's control. My flight meets the qualifying criteria under the applicable regulations.

I hereby claim ${totalClaim}.${expenseTotal > 0 && Array.isArray(expenses) ? '\n\nBreakdown of out-of-pocket expenses:\n' + expenses.map(e => `  - ${e.description || e.category}: INR ${Number(e.amount).toLocaleString()}`).join('\n') : ''}

I request that your airline responds to this claim within 14 days of the date of this letter. Should I not receive a satisfactory response within this period, I will be compelled to escalate this matter to the DGCA AirSewa complaint portal at airsewa.gov.in, the National Consumer Disputes Redressal Commission, and will explore all available legal remedies without further notice.

I trust that ${airlineName} will handle this matter promptly and professionally.

Yours sincerely,

${passengerName}
PNR: ${pnr || 'N/A'}
Flight: ${flightNumber} | Date: ${flightDate} | Route: ${origin} to ${destination}`
  }

  if (claimType === 'baggage_damage' || claimType === 'baggage_lost') {
    const baggageType = claimType === 'baggage_lost' ? 'loss' : 'damage'
    return `To,
Customer Relations Department
${airlineName}

Date: ${today()}

Subject: Formal Claim for Baggage ${baggageType === 'loss' ? 'Loss' : 'Damage'} — Flight ${flightNumber}, ${flightDate}

Dear Sir/Madam,
${escalationPara}
I am writing to formally claim compensation for the ${baggageType} of my checked baggage on Flight ${flightNumber}, operated on ${flightDate} from ${origin} to ${destination}.

My booking reference (PNR) is: ${pnr || 'Available on request'}

Under ${clause}, airlines are liable for checked baggage that is damaged or lost during carriage. The maximum liability under this convention is SDR 1,288 (approximately ${amountStr}).

I am claiming ${totalClaim} for the ${baggageType} of my property.

I request that your airline processes this claim and responds within 14 days. Failure to do so will result in escalation to the DGCA, the relevant consumer forum, and legal proceedings if necessary.

Yours sincerely,

${passengerName}
PNR: ${pnr || 'N/A'}
Flight: ${flightNumber} | Date: ${flightDate} | Route: ${origin} to ${destination}`
  }

  if (claimType === 'denied_boarding') {
    return `To,
Customer Relations Department
${airlineName}

Date: ${today()}

Subject: Formal Compensation Claim — Denied Boarding, Flight ${flightNumber}, ${flightDate}

Dear Sir/Madam,
${escalationPara}
I am writing to formally request compensation following my involuntary denial of boarding on Flight ${flightNumber} on ${flightDate} from ${origin} to ${destination}, despite holding a confirmed reservation.

My booking reference (PNR) is: ${pnr || 'Available on request'}

Under ${clause}, airlines are required to seek volunteers before involuntarily denying boarding to passengers. When passengers are involuntarily denied boarding, they are entitled to statutory compensation.

I am claiming ${totalClaim}.

I request your airline to respond within 14 days of receipt of this letter. Failing an adequate response, I will escalate this matter to the DGCA AirSewa portal and the appropriate consumer redressal authority.

Yours sincerely,

${passengerName}
PNR: ${pnr || 'N/A'}
Flight: ${flightNumber} | Date: ${flightDate} | Route: ${origin} to ${destination}`
  }

  return `To,
Customer Relations Department
${airlineName}

Date: ${today()}

Subject: Formal Compensation Claim — Flight ${flightNumber}, ${flightDate}

Dear Sir/Madam,

I am writing to formally request compensation in relation to Flight ${flightNumber} on ${flightDate} from ${origin} to ${destination}. My booking reference is ${pnr || 'available on request'}.

Under ${clause}, I am entitled to compensation of ${totalClaim}.

Please respond within 14 days.

Yours sincerely,
${passengerName}`
}
