import React, { useState, useEffect, useRef } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, Sparkles, AlertCircle } from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import LetterPreview from '../components/LetterPreview.jsx'
import { useAuthContext } from '../App.jsx'
import { useToast } from '../App.jsx'
import { getClaimById, saveLetter, updateClaim } from '../lib/supabase.js'
import { generateFallbackLetter } from '../lib/letterTemplates.js'
import { getAirlineName } from '../lib/rightsEngine.js'

const CLAIM_TYPE_LABELS = {
  delay: 'Flight Delay', cancellation: 'Cancellation',
  baggage_damage: 'Baggage Damage', baggage_lost: 'Baggage Lost',
  denied_boarding: 'Denied Boarding', missed_connection: 'Missed Connection',
}

export default function LetterGenerator() {
  const { claimId }        = useParams()
  const [searchParams]     = useSearchParams()
  const navigate           = useNavigate()
  const { user }           = useAuthContext()
  const toast              = useToast()

  const [letter,       setLetter]       = useState('')
  const [displayed,    setDisplayed]    = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [isTyping,     setIsTyping]     = useState(false)
  const [claimData,    setClaimData]    = useState(null)
  const [error,        setError]        = useState(null)
  const [letterType,   setLetterType]   = useState('initial')
  const typingRef = useRef(null)

  // Build claimData from URL params + fetched claim
  const fromParams = {
    flightNumber:       (searchParams.get('flight') || '').toUpperCase(),
    flightDate:         searchParams.get('date') || '',
    origin:             searchParams.get('origin') || '',
    destination:        searchParams.get('dest') || '',
    claimType:          searchParams.get('type') || 'delay',
    delayMinutes:       Number(searchParams.get('delay') || 0),
    pnr:                searchParams.get('pnr') || '',
    applicableLaw:      searchParams.get('law') || 'DGCA',
    compensationAmount: Number(searchParams.get('amount') || 0),
    currency:           searchParams.get('currency') || 'INR',
    passengerName:      decodeURIComponent(searchParams.get('name') || ''),
    airlineIata:        searchParams.get('airline') || '',
    airlineName:        getAirlineName(searchParams.get('airline') || ''),
    isEscalation:       searchParams.get('escalate') === 'true',
  }

  useEffect(() => {
    const init = async () => {
      let data = { ...fromParams }

      // Try to fetch from Supabase
      if (claimId && user) {
        const { data: claim } = await getClaimById(claimId)
        if (claim) {
          data = {
            ...data,
            flightNumber:       claim.flight_number       || data.flightNumber,
            flightDate:         claim.flight_date         || data.flightDate,
            origin:             claim.origin_iata         || data.origin,
            destination:        claim.destination_iata    || data.destination,
            claimType:          claim.claim_type          || data.claimType,
            delayMinutes:       claim.delay_minutes       || data.delayMinutes,
            pnr:                claim.pnr                 || data.pnr,
            applicableLaw:      claim.applicable_law      || data.applicableLaw,
            compensationAmount: claim.compensation_amount || data.compensationAmount,
            currency:           claim.currency            || data.currency,
            passengerName:      claim.passenger_name      || data.passengerName,
            airlineIata:        claim.airline_iata        || data.airlineIata,
            airlineName:        getAirlineName(claim.airline_iata) || data.airlineName,
            expenses:           claim.expenses            || [],

            // Check for existing letter
            existingLetter: claim.generated_letters?.[0]?.letter_text || null,
          }
        }
      }

      setClaimData(data)

      // If existing letter found, show it without regenerating
      if (data.existingLetter && !fromParams.isEscalation) {
        setLetterType('initial')
        typewriterReveal(data.existingLetter)
      } else {
        // Auto-generate on mount
        generateLetter(data, fromParams.isEscalation ? 'escalation' : 'initial')
      }
    }
    init()
  }, [claimId])

  // Typewriter reveal
  const typewriterReveal = (text) => {
    setLetter(text)
    setDisplayed('')
    setIsTyping(true)
    let i = 0
    typingRef.current = setInterval(() => {
      i++
      setDisplayed(text.slice(0, i))
      if (i >= text.length) {
        clearInterval(typingRef.current)
        setIsTyping(false)
      }
    }, 12)
  }

  useEffect(() => () => { if (typingRef.current) clearInterval(typingRef.current) }, [])

  const generateLetter = async (data = claimData, type = letterType) => {
    if (!data) return
    setIsGenerating(true)
    setDisplayed('')
    setLetter('')
    setError(null)

    try {
      // Try serverless API (Groq)
      let generatedLetter = null
      try {
        const res = await fetch('/api/letter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ claimData: { ...data, isEscalation: type === 'escalation' }, letterType: type }),
        })
        if (res.ok) {
          const json = await res.json()
          if (json.letter) generatedLetter = json.letter
        }
      } catch {
        // API unavailable — use fallback
      }

      // Fallback to template
      if (!generatedLetter) {
        await new Promise(r => setTimeout(r, 2000)) // simulate generation delay
        generatedLetter = generateFallbackLetter({ ...data, isEscalation: type === 'escalation' })
      }

      setIsGenerating(false)
      setLetterType(type)
      typewriterReveal(generatedLetter)

      // Save to Supabase
      if (claimId && user) {
        const existingLetters = data.existingLetter ? 1 : 0
        await saveLetter({
          claim_id:    claimId,
          letter_text: generatedLetter,
          letter_type: type,
          version:     existingLetters + 1,
          generated_at: new Date().toISOString(),
        })
        if (type !== 'escalation') {
          await updateClaim(claimId, { status: 'submitted', submitted_at: new Date().toISOString() })
        } else {
          await updateClaim(claimId, { status: 'escalated' })
        }
        toast('Letter saved to your account', 'success')
      }
    } catch (e) {
      setIsGenerating(false)
      setError('Generation failed. Using template letter.')
      const fallback = generateFallbackLetter({ ...data, isEscalation: type === 'escalation' })
      typewriterReveal(fallback)
    }
  }

  const handleRegenerate = () => generateLetter(claimData, letterType)

  const handleEscalate = () => {
    setLetterType('escalation')
    generateLetter(claimData, 'escalation')
  }

  return (
    <div className="page-wrapper" style={{ paddingTop: 60, background: 'var(--bg-2)' }}>
      <Navbar />

      <div style={{ maxWidth: 760, margin: '0 auto', padding: '40px 24px 80px' }}>
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 28 }}>
          <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, padding: 0, marginBottom: 16 }}>
            <ArrowLeft size={14} /> Back
          </button>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h1 style={{ fontFamily: 'Syne', fontSize: 26, fontWeight: 800, marginBottom: 4 }}>
                {letterType === 'escalation' ? '⚡ Escalation letter' : '📄 Claim letter'}
              </h1>
              {claimData && (
                <p style={{ fontSize: 14, color: 'var(--muted)' }}>
                  {claimData.flightNumber} · {CLAIM_TYPE_LABELS[claimData.claimType] || claimData.claimType}
                  {claimData.passengerName ? ` · ${claimData.passengerName}` : ''}
                </p>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {letterType !== 'escalation' && (
                <motion.button whileTap={{ scale: 0.97 }} onClick={handleEscalate} disabled={isGenerating || isTyping} className="btn btn-ghost btn-sm" style={{ gap: 6 }}>
                  ⚡ Generate escalation
                </motion.button>
              )}
              <motion.button whileTap={{ scale: 0.97 }} onClick={handleRegenerate} disabled={isGenerating || isTyping} className="btn btn-secondary btn-sm" style={{ gap: 6 }}>
                <Sparkles size={14} /> Regenerate
              </motion.button>
            </div>
          </div>
        </motion.div>

        {/* Letter type tabs */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
          {['initial', 'escalation'].map(type => (
            <button key={type} onClick={() => { if (type !== letterType) { setLetterType(type); generateLetter(claimData, type) } }}
              style={{
                padding: '6px 16px', borderRadius: 999, fontSize: 13, cursor: 'pointer', border: '1px solid var(--border-2)',
                background: letterType === type ? 'var(--blue)' : 'transparent',
                color: letterType === type ? 'white' : 'var(--muted)',
                fontWeight: letterType === type ? 600 : 400, transition: 'all 0.2s',
              }}
            >
              {type === 'initial' ? '📄 Initial claim' : '⚡ Escalation'}
            </button>
          ))}
        </div>

        {/* Error banner */}
        <AnimatePresence>
          {error && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              style={{ display: 'flex', gap: 10, padding: '12px 16px', background: 'var(--amber-bg)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 'var(--radius-md)', fontSize: 13, color: 'var(--amber)', marginBottom: 20 }}
            >
              <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Letter */}
        <LetterPreview
          letter={displayed}
          claimData={claimData}
          onRegenerate={handleRegenerate}
          isGenerating={isGenerating}
        />

        {/* Typing indicator */}
        {isTyping && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ textAlign: 'center', marginTop: 12, fontSize: 12, color: 'var(--muted)' }}>
            ✍ Writing your letter...
          </motion.div>
        )}
      </div>
    </div>
  )
}
