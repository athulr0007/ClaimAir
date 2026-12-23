import React from 'react'
import { Copy, Printer, Mail, ExternalLink } from 'lucide-react'
import { getAirlineEmail } from '../lib/rightsEngine.js'
import { claimToLetterData, letterSubject } from '../lib/letterTemplates.js'
import { locate } from '../lib/airports.js'
import { useToast } from '../App.jsx'

const MAX_MAIL_LINK = 2000

/* `letter` is the full text; `shown` is the part revealed so far, or null when all of it is */
export default function LetterPreview({ claim, letter, shown, isWriting, isEscalation }) {
  const toast = useToast()
  const airlineEmail = getAirlineEmail(claim.airline_iata)
  const airline = claim.airline_name || 'the airline'
  const touchesIndia = [claim.origin_iata, claim.destination_iata].some(iata => locate({ iata }).country === 'IN')
  const disabled = isWriting || !letter

  const copy = async () => {
    try { await navigator.clipboard.writeText(letter); toast('Letter copied', 'success') }
    catch { toast('Copying is blocked here. Select the text and copy it yourself.', 'error') }
  }

  const email = async () => {
    const subject = encodeURIComponent(letterSubject(claimToLetterData(claim), isEscalation))
    const link = `mailto:${airlineEmail || ''}?subject=${subject}`
    const full = `${link}&body=${encodeURIComponent(letter)}`
    if (full.length <= MAX_MAIL_LINK) { window.location.href = full; return }
    // Windows drops longer mail links, so hand the letter over through the clipboard
    try {
      await navigator.clipboard.writeText(letter)
      toast('Letter copied. Paste it into the email.', 'success')
    } catch { toast('Copy the letter below into the email yourself.', 'info') }
    window.location.href = link
  }

  return (
    <div>
      <article className="letter-paper" aria-busy={isWriting}>
        {isWriting ? (
          <div role="status" style={{ minHeight: 280, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, color: 'var(--muted)', fontSize: 14 }}>
            <div className="spinner spinner-dark" /> Writing your letter...
          </div>
        ) : (
          <>
            {/* Print always gets the whole letter, even while it is still being revealed */}
            <pre className={`letter-text ${shown == null ? '' : 'typewriter-cursor no-print'}`}>{shown ?? letter}</pre>
            {shown != null && <pre className="letter-text print-only">{letter}</pre>}
          </>
        )}
      </article>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginTop: 16 }}>
        <button onClick={email} disabled={disabled} className="btn btn-primary" style={{ height: 46 }}><Mail size={15} /> Open in email</button>
        <button onClick={copy} disabled={disabled} className="btn btn-secondary" style={{ height: 46 }}><Copy size={15} /> Copy</button>
        <button onClick={() => window.print()} disabled={disabled} className="btn btn-secondary" style={{ height: 46 }}><Printer size={15} /> Print or save PDF</button>
      </div>

      <div className="note" style={{ marginTop: 16 }}>
        <p>
          Read the letter before you send it. {airlineEmail
            ? <>It goes to <strong>{airlineEmail}</strong>, an address {airline} lists on its website. Check it is still current.</>
            : <>We don't have a confirmed address for {airline}. Look up its customer relations or nodal officer email on its own website.</>}
          {' '}Attach your ticket{claim.expenses?.length ? ' and receipts' : ''}{claim.baggage_claims?.length ? ' and photos' : ''} yourself.
        </p>
        {touchesIndia && (
          <p style={{ marginTop: 8 }}>
            No answer? Complain on the government's{' '}
            <a href="https://airsewa.gov.in" target="_blank" rel="noreferrer" style={{ color: 'var(--blue)', fontWeight: 600 }}>AirSewa portal <ExternalLink size={11} /></a>.
          </p>
        )}
        <p style={{ marginTop: 8 }}>ClaimAir gives general information, not legal advice.</p>
      </div>
    </div>
  )
}
