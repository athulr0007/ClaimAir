import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useSearchParams, useNavigate, useLocation, Link } from 'react-router-dom'
import { ArrowLeft, Sparkles, Check, Pencil } from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import LetterPreview from '../components/LetterPreview.jsx'
import ClaimPack from '../components/ClaimPack.jsx'
import DemoBanner from '../components/DemoBanner.jsx'
import { ReminderButton } from '../components/ClaimTimeline.jsx'
import { useAuthContext, useToast } from '../App.jsx'
import { getClaimById, saveLetter, updateLetter, updateClaim } from '../lib/supabase.js'
import { deviceStore, isDemoId } from '../lib/demoClaims.js'
import { REPLY_DAYS, isOverdue } from '../lib/timeline.js'
import { daysSince } from '../lib/dates.js'
import { markedSent } from '../lib/claimUpdates.js'
import { claimToLetterData, generateFallbackLetter, isOutOfDate } from '../lib/letterTemplates.js'
import { CLAIM_TYPE_LABELS } from '../lib/rightsEngine.js'

const newest = (letters, type) => (letters || [])
  .filter(l => (l.letter_type || 'initial') === type)
  .sort((a, b) => new Date(b.generated_at) - new Date(a.generated_at))[0]

export default function LetterGenerator() {
  const { claimId }    = useParams()
  const [searchParams] = useSearchParams()
  const location       = useLocation()
  const navigate       = useNavigate()
  const { user, loading: authLoading } = useAuthContext()
  const toast          = useToast()
  const demo           = isDemoId(claimId)
  const userId         = demo ? null : user?.id
  const store          = deviceStore(claimId)
  const home           = demo ? '/demo' : '/my-claims'

  const [claim,      setClaim]      = useState(null)
  const [loadState,  setLoadState]  = useState('loading') // loading | ready | missing | failed
  const [type,       setType]       = useState(searchParams.get('escalate') === 'true' ? 'escalation' : 'initial')
  const [writing,    setWriting]    = useState(false)
  const [shown,      setShown]      = useState(null) // text revealed so far, or null when complete
  const [notice,     setNotice]     = useState('')
  const [marking,    setMarking]    = useState(false)
  const typing = useRef(null)
  const alive  = useRef(true)

  const letter = newest(claim?.generated_letters, type)
  const daysSinceSent = claim?.submitted_at ? daysSince(claim.submitted_at) : null
  const canEscalate = !!claim && isOverdue(claim)

  const stopTyping = () => { clearInterval(typing.current); setShown(null) }

  const reveal = (text) => {
    clearInterval(typing.current)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(null)
    let i = 0
    setShown('')
    typing.current = setInterval(() => {
      i += 12
      if (i >= text.length) stopTyping()
      else setShown(text.slice(0, i))
    }, 20)
  }

  const write = useCallback(async (source, letterType) => {
    setWriting(true)
    setNotice('')
    clearInterval(typing.current)
    setShown(null)
    const claimData = claimToLetterData(source)
    let text = null
    try {
      const res = await fetch('/api/letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claimData, letterType }),
      })
      if (res.ok) text = (await res.json()).letter
    } catch { /* fall through to the template */ }
    const fromTemplate = !text
    if (fromTemplate) text = generateFallbackLetter({ ...claimData, isEscalation: letterType === 'escalation' })

    const row = {
      letter_text: text, letter_type: letterType, generated_at: new Date().toISOString(),
      version: (source.generated_letters || []).filter(l => (l.letter_type || 'initial') === letterType).length + 1,
    }
    let saved = { ...row, id: crypto.randomUUID() }
    let failed = false
    if (userId) {
      const { data, error } = await saveLetter({ ...saved, claim_id: source.id })
      if (error) failed = true
      else saved = data
    } else deviceStore(source.id).update(source.id, { generated_letters: [...(source.generated_letters || []), saved] })

    if (!alive.current) return
    setClaim(c => ({ ...c, generated_letters: [...(c.generated_letters || []), saved] }))
    setWriting(false)
    setNotice([
      fromTemplate && 'The AI writer could not be reached, so this letter uses our standard template. Choose "Write again" to retry.',
      failed && 'This letter could not be saved to your account. Copy or download it before you leave.',
    ].filter(Boolean).join(' '))
    reveal(text)
  }, [userId])

  useEffect(() => {
    if (authLoading && !demo) return
    let stale = false
    alive.current = true
    const load = async () => {
      const { data, error } = await (userId ? getClaimById(claimId) : { data: store.get(claimId) })
      if (stale) return
      if (!data) { setLoadState(error ? 'failed' : 'missing'); return }
      setClaim(data)
      setLoadState('ready')
      const fresh = location.state?.fresh
      if (fresh) navigate(`${location.pathname}${location.search}`, { replace: true, state: null }) // a reload must not write another one
      if (fresh || !newest(data.generated_letters, 'initial')) {
        setType('initial')
        write(data, 'initial')
      } else if (type === 'escalation' && !newest(data.generated_letters, 'escalation')) {
        if (isOverdue(data)) write(data, 'escalation')
        else setType('initial')
      }
    }
    load()
    return () => { stale = true; alive.current = false; clearInterval(typing.current) }
  }, [claimId, authLoading, userId]) // eslint-disable-line react-hooks/exhaustive-deps

  const openTab = (next) => {
    if (next === type) return
    stopTyping()
    setNotice('')
    setType(next)
    if (!newest(claim.generated_letters, next)) write(claim, next)
  }

  const markSent = async () => {
    setMarking(true)
    const now = new Date().toISOString()
    const updates = markedSent(type, now)
    if (userId) {
      const { error } = await updateClaim(claimId, updates)
      if (error) {
        setMarking(false)
        toast('This could not be saved. Please try again.', 'error')
        return
      }
      if (letter?.id) await updateLetter(letter.id, { sent_at: now })
    } else store.update(claimId, updates)
    toast(type === 'escalation' ? 'Marked as sent' : `Marked as sent. We'll offer a follow-up letter if ${REPLY_DAYS} days pass without a reply.`, 'success')
    navigate(home)
  }

  const saveDocuments = async (change) => {
    const { data, error } = await updateClaim(claimId, saved => ({ incident: { ...saved.incident, documents: change(saved.incident.documents || []) } }))
    if (error) return false
    setClaim(c => ({ ...c, incident: data.incident }))
    return true
  }

  const alreadySent = claim && (type === 'escalation' ? claim.status === 'escalated' || !!claim.incident?.followUpSentAt : !!claim.submitted_at)

  return (
    <div className="page-wrapper" style={{ paddingTop: 60, background: 'var(--bg-2)' }}>
      <Navbar />
      <main style={{ maxWidth: 712, margin: '0 auto', padding: '40px 16px 80px' }}>
        {demo && <DemoBanner />}
        <Link to={home} className="back-link"><ArrowLeft size={14} /> {demo ? 'Demo dashboard' : 'My claims'}</Link>

        {loadState === 'loading' && <div className="skeleton" style={{ height: 420, borderRadius: 'var(--radius-lg)' }} />}

        {(loadState === 'missing' || loadState === 'failed') && (
          <div className="form-card" style={{ textAlign: 'center' }}>
            <h1 style={{ fontSize: 22, marginBottom: 8 }}>{loadState === 'missing' ? 'Claim not found' : 'This letter could not be loaded'}</h1>
            <p style={{ color: 'var(--muted)', marginBottom: 20 }}>
              {loadState === 'missing' ? 'It may have been deleted, or saved in another account or browser.' : 'Check your connection and reload the page.'}
            </p>
            <Link to="/flight-result" className="btn btn-primary">Check a flight</Link>
          </div>
        )}

        {loadState === 'ready' && claim && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
              <div>
                <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 4 }}>{type === 'escalation' ? 'Follow-up letter' : 'Your claim letter'}</h1>
                <p style={{ fontSize: 14, color: 'var(--muted)' }}>{claim.flight_number} · {CLAIM_TYPE_LABELS[claim.claim_type]} · {claim.passenger_name}</p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Link to={`/claim/${claimId}/edit`} className="btn btn-ghost btn-sm"><Pencil size={13} /> Edit claim</Link>
                <button onClick={() => write(claim, type)} disabled={writing} className="btn btn-secondary btn-sm"><Sparkles size={14} /> Write again</button>
              </div>
            </div>

            {(canEscalate || newest(claim.generated_letters, 'escalation')) && (
              <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
                {[['initial', 'First letter'], ['escalation', 'Follow-up']].map(([value, label]) => (
                  <button key={value} onClick={() => openTab(value)} disabled={writing} aria-pressed={type === value}
                    className={`btn btn-sm ${type === value ? 'btn-primary' : 'btn-secondary'}`} style={{ borderRadius: 999 }}>{label}</button>
                ))}
              </div>
            )}

            {notice && <p className="note note-amber" role="status" style={{ marginBottom: 16 }}>{notice}</p>}

            {!writing && !alreadySent && isOutOfDate(letter, claim) && (
              <div className="note note-amber" role="status" style={{ marginBottom: 16 }}>
                <p style={{ marginBottom: 10 }}>You changed this claim after the letter was written, so the letter may have old details. Write it again before you send it.</p>
                <button onClick={() => write(claim, type)} className="btn btn-primary btn-sm"><Sparkles size={14} /> Write a new letter</button>
              </div>
            )}

            <LetterPreview claim={claim} letter={letter?.letter_text || ''} shown={shown} isWriting={writing} isEscalation={type === 'escalation'} sample={demo} />

            <ClaimPack claim={claim} letterText={letter?.letter_text || ''} userId={userId} sample={demo} disabled={writing || !letter} onSaveDocuments={saveDocuments} />

            {letter && !writing && (
              <div className="form-card" style={{ marginTop: 16 }}>
                <h2 style={{ fontSize: 16, marginBottom: 6 }}>{alreadySent ? 'Sent' : 'After you send it'}</h2>
                <p style={{ fontSize: 14, color: 'var(--muted)', marginBottom: alreadySent ? 0 : 14 }}>
                  {alreadySent
                    ? type === 'escalation' ? 'You marked this follow-up as sent.'
                      : `You marked this as sent ${daysSinceSent === 0 ? 'today' : `${daysSinceSent} day${daysSinceSent === 1 ? '' : 's'} ago`}. ${canEscalate ? 'If the airline has not replied, open the follow-up above.' : `You can write a follow-up in ${REPLY_DAYS - daysSinceSent} day${REPLY_DAYS - daysSinceSent === 1 ? '' : 's'} if there is no reply.`}`
                    : 'Mark it as sent so ClaimAir can count the 14 days the airline has to reply.'}
                </p>
                {!alreadySent && <button onClick={markSent} disabled={marking} className="btn btn-primary"><Check size={15} /> I've sent this letter</button>}
                {alreadySent && type === 'initial' && !canEscalate && <div style={{ marginTop: 14 }}><ReminderButton claim={claim} /></div>}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
