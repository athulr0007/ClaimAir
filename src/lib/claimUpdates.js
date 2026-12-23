// A claim's `incident` holds several things saved from different pages, so a change to it has to start
// from what is saved now, not from what a page loaded earlier. Such changes are functions:
//   updateClaim(id, claim => ({ incident: { ...claim.incident, complaintAt } }))
export const resolveUpdates = (updates, claim) => (typeof updates === 'function' ? updates(claim) : updates)

/** Parts of `incident` that record progress. Editing the claim's answers must leave them as they are. */
const PROGRESS = ['documents', 'followUpSentAt', 'complaintAt', 'complaintRef']

export const splitIncident = (incident = {}) => {
  const answers = { ...incident }
  const progress = {}
  for (const key of PROGRESS) {
    if (key in answers) progress[key] = answers[key]
    delete answers[key]
  }
  return { answers, progress }
}

/** Marking a letter as sent never undoes an answer from the airline that is already recorded. */
export const markedSent = (type, now) => claim => (type === 'escalation'
  ? { status: ['submitted', 'pending'].includes(claim.status) ? 'escalated' : claim.status, incident: { ...claim.incident, followUpSentAt: now } }
  : { status: claim.status === 'draft' ? 'submitted' : claim.status, submitted_at: now })
