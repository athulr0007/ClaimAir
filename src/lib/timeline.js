import { claimToLetterData, letterFacts, joinAsks } from './letterTemplates.js'
import { CLAIM_TYPE_LABELS } from './rightsEngine.js'
import { locate } from './airports.js'
import { addDays, daysSince } from './dates.js'

export const REPLY_DAYS = 14

export const replyDue = claim => (claim.submitted_at ? addDays(claim.submitted_at, REPLY_DAYS) : null)
export const isOverdue = (claim, now = new Date()) => !!claim.submitted_at && daysSince(claim.submitted_at, now) >= REPLY_DAYS

/** Who to complain to when the airline refuses or stays silent. `waitDays` is how long the airline gets to answer first. */
export const complaintBody = (claim) => {
  const byLaw = {
    EU261: {
      name: 'the national enforcement body', waitDays: 62, url: 'https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_en.htm',
      how: 'You can complain to the enforcement body of the country where it happened if the airline has not replied within 2 months, or you disagree with its answer.',
    },
    UK261: {
      name: 'dispute resolution or the UK CAA', waitDays: 56, url: 'https://www.caa.co.uk/air-passengers/travel-problems-and-rights/travel-complaints/how-the-caa-can-help/',
      how: 'You can go further if the airline has not replied within 8 weeks, or you disagree with its final answer. The CAA page shows whether to use a dispute resolution body or the CAA itself.',
    },
    DOT: {
      name: 'the US Department of Transportation', waitDays: 60, url: 'https://www.transportation.gov/airconsumer/complaint-process',
      how: 'US rules give the airline 60 days to answer a written complaint in full. You can then complain online.',
    },
  }[claim.applicable_law]
  if (byLaw) return byLaw
  if (![claim.origin_iata, claim.destination_iata].some(iata => locate({ iata }).country === 'IN')) return null
  return {
    name: 'AirSewa', waitDays: 0, url: 'https://airsewa.gov.in/#/grievance/grievance-redressal',
    how: 'AirSewa is the Indian government\'s portal for air travel complaints. Choose "Report a new grievance". It asks you to log in or sign up first.',
  }
}

/** A short complaint to paste into the authority's form, made only from the saved facts. */
export const complaintText = (claim) => {
  const data = claimToLetterData(claim)
  const f = letterFacts(data)
  return [
    `Complaint about ${data.airlineName || 'the airline'}: ${CLAIM_TYPE_LABELS[data.claimType]}`,
    `Flight ${data.flightNumber}, ${data.origin} to ${data.destination}, ${f.flightDate}.${data.pnr ? ` PNR ${data.pnr}.` : ''} Passenger: ${data.passengerName}.`,
    f.facts.join(' '),
    f.sentDate && `I wrote to the airline on ${f.sentDate}. ${claim.status === 'rejected' ? 'It refused my claim.' : 'I have not received a satisfactory reply.'}`,
    `${f.clause ? `Under ${f.clause}, I` : 'I'} am asking for ${joinAsks(f.asks)}.`,
  ].filter(Boolean).join('\n\n')
}

/** The steps of a claim in order. `state` is done, next (what to do now), waiting or later. */
export const claimTimeline = (claim, now = new Date()) => {
  const letters = [...(claim.generated_letters || [])].sort((a, b) => new Date(a.generated_at) - new Date(b.generated_at))
  const first = letters.find(l => (l.letter_type || 'initial') === 'initial')
  const incident = claim.incident || {}
  const sent = !!claim.submitted_at
  const due = replyDue(claim)
  const overdue = isOverdue(claim, now)
  const body = complaintBody(claim)
  const { status } = claim

  const steps = [
    { key: 'saved', title: 'Claim saved', date: claim.created_at, state: 'done' },
    { key: 'letter', title: first ? 'Letter written' : 'Write your letter', date: first?.generated_at, state: first ? 'done' : 'next' },
    { key: 'sent', title: sent ? 'Letter sent' : 'Send it to the airline', date: claim.submitted_at, state: sent ? 'done' : first ? 'next' : 'later' },
  ]
  const followUp = { key: 'followUp', title: 'Follow-up sent', date: incident.followUpSentAt, state: 'done' }
  const followedUp = status === 'escalated' || !!incident.followUpSentAt
  if (status === 'approved') return [...steps, ...(followedUp ? [followUp] : []), { key: 'paid', title: 'Airline paid', date: claim.airline_response_date, state: 'done' }]

  if (status === 'rejected') {
    const refused = { key: 'reply', title: 'Airline refused', date: claim.airline_response_date, state: 'done' }
    const after = followedUp && incident.followUpSentAt.slice(0, 10) > (claim.airline_response_date || '')
    steps.push(...(!followedUp ? [refused] : after ? [refused, followUp] : [followUp, refused]))
  } else {
    steps.push({ key: 'reply', title: overdue ? 'No reply after 14 days' : 'Reply due', date: due, state: !sent ? 'later' : overdue ? 'done' : 'waiting' })
    steps.push(followedUp ? followUp : { key: 'followUp', title: 'Send a follow-up', state: overdue ? 'next' : 'later' })
  }
  if (body) {
    const filed = !!incident.complaintAt
    const allowed = sent ? addDays(claim.submitted_at, body.waitDays) : null
    const tooEarly = followedUp && status !== 'rejected' && sent && daysSince(claim.submitted_at, now) < body.waitDays
    const ready = status === 'rejected' || followedUp
    steps.push({
      key: 'complaint', title: filed ? `Complaint made to ${body.name}` : `Complain to ${body.name}`, date: filed ? incident.complaintAt : tooEarly ? allowed : null,
      detail: filed && incident.complaintRef ? `Reference ${incident.complaintRef}` : !filed && tooEarly ? 'if there is still no answer' : '',
      state: filed ? 'done' : tooEarly ? 'waiting' : ready ? 'next' : 'later',
    })
  }
  return steps
}

const icsText = value => value.replace(/[\\;,]/g, c => `\\${c}`).replace(/\n/g, '\\n')
const icsDate = date => date.toLocaleDateString('en-CA').replace(/-/g, '')

/** A calendar file with an all-day reminder for the day the reply is due. */
export const reminderIcs = (claim, now = new Date()) => {
  const due = replyDue(claim)
  if (!due) return null
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ClaimAir//Reminder//EN', 'BEGIN:VEVENT',
    `UID:${claim.id}@claimair`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;VALUE=DATE:${icsDate(due)}`,
    `DTEND;VALUE=DATE:${icsDate(addDays(due, 1))}`,
    `SUMMARY:${icsText(`Did the airline answer? ${claim.flight_number} claim`)}`,
    `DESCRIPTION:${icsText('14 days have passed.\nNo answer: send a follow-up.')}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Check your claim', 'TRIGGER:PT9H', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n')
}
