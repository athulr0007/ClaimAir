import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Clock, Copy, ExternalLink, CalendarPlus } from 'lucide-react'
import { claimTimeline, complaintBody, complaintText, reminderIcs } from '../lib/timeline.js'
import { saveAs } from '../lib/prepareFile.js'
import { formatDay } from '../lib/dates.js'
import { useToast } from '../App.jsx'

const STATE_TEXT = { done: 'Done', next: 'Do this next', waiting: 'Waiting', later: 'Later' }

export function ReminderButton({ claim }) {
  return (
    <button type="button" className="btn btn-secondary btn-sm"
      onClick={() => saveAs(reminderIcs(claim), `claim-${claim.flight_number}-reminder.ics`, 'text/calendar')}>
      <CalendarPlus size={14} /> Add reminder to calendar
    </button>
  )
}

/* What has happened with a claim and what to do next. `onUpdate(claim => changes)` saves to the claim. */
export default function ClaimTimeline({ claim, onUpdate }) {
  const steps = claimTimeline(claim)
  const waiting = steps.some(s => s.key === 'reply' && s.state === 'waiting')
  const complaint = steps.find(s => s.key === 'complaint')
  const next = steps.find(s => s.state === 'next')

  return (
    <div style={{ marginBottom: 20 }}>
      <ol className="timeline" aria-label="Progress of this claim">
        {steps.map(s => (
          <li key={s.key} className={`timeline-step timeline-${s.state}`} aria-current={s.state === 'next' ? 'step' : undefined}>
            <span className="timeline-dot" aria-hidden="true">{s.state === 'done' ? <Check size={12} /> : s.state === 'waiting' ? <Clock size={12} /> : null}</span>
            <span>
              <span className="timeline-title">{s.title}</span>
              <span className="sr-only"> ({STATE_TEXT[s.state]})</span>
              <span className="timeline-date">{[formatDay(s.date), s.detail].filter(Boolean).join(' · ')}</span>
            </span>
          </li>
        ))}
      </ol>
      {next?.key === 'followUp' && (
        <Link to={`/letter/${claim.id}?escalate=true`} className="btn btn-primary btn-sm">Write follow-up</Link>
      )}
      {waiting && <ReminderButton claim={claim} />}
      {complaint?.state === 'next' && <ComplaintHelp claim={claim} onUpdate={onUpdate} />}
    </div>
  )
}

function ComplaintHelp({ claim, onUpdate }) {
  const toast = useToast()
  const [reference, setReference] = useState('')
  const [saving, setSaving] = useState(false)
  const body = complaintBody(claim)
  const text = complaintText(claim)

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); toast('Complaint text copied', 'success') }
    catch { toast('Copying is blocked here. Select the text and copy it yourself.', 'error') }
  }
  const markFiled = async (e) => {
    e.preventDefault()
    setSaving(true)
    await onUpdate(saved => ({ incident: { ...saved.incident, complaintAt: new Date().toISOString(), complaintRef: reference.trim() } }))
    setSaving(false)
  }

  return (
    <div className="note note-blue">
      <strong>Complain to {body.name}</strong>
      <ol style={{ paddingLeft: 18, margin: '8px 0 12px' }}>
        <li>{body.how}</li>
        <li>Paste the text below into the complaint.</li>
        <li>Attach your claim pack, which you can download from the letter page.</li>
        <li>Save the reference number here.</li>
      </ol>
      <textarea readOnly aria-label="Complaint text" className="form-textarea" value={text} style={{ minHeight: 130, fontSize: 13 }} />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '10px 0 14px' }}>
        <button type="button" onClick={copy} className="btn btn-secondary btn-sm"><Copy size={13} /> Copy text</button>
        <a href={body.url} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">Open the official page <ExternalLink size={13} /></a>
      </div>
      <form onSubmit={markFiled} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input aria-label="Complaint reference number" className="form-input" style={{ flex: '1 1 180px', height: 40, fontSize: 13 }} maxLength={60}
          placeholder="Reference number (optional)" value={reference} onChange={e => setReference(e.target.value)} />
        <button disabled={saving} className="btn btn-secondary btn-sm">I've complained</button>
      </form>
    </div>
  )
}
