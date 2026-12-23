import React, { useState, useEffect, useRef } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Luggage, GitMerge, Receipt, ArrowRight } from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import FlightCard from '../components/FlightCard.jsx'
import RightsCalculator from '../components/RightsCalculator.jsx'
import ManualFlightForm from '../components/ManualFlightForm.jsx'
import { calculateRights } from '../lib/rightsEngine.js'
import { SAMPLE_FLIGHTS, getSampleFlight, sampleFlightUrl } from '../lib/sampleFlights.js'
import { supabase } from '../lib/supabase.js'

const SOURCE_LABELS = {
  live: 'Live', cache: 'Saved', sample: 'Sample', manual: 'Entered by you',
  not_found: 'Not found', unavailable: 'Unavailable', loading: 'Loading…',
}

// A cancelled flight is a cancellation claim even if the visitor searched for a delay
const effectiveType = (flight, type) =>
  type === 'delay' && flight?.flight_status === 'cancelled' ? 'cancellation' : type

/* ── Skeleton ── */
function Skeleton({ w = '100%', h = 20, style = {} }) {
  return <div className="skeleton" style={{ width: w, height: h, borderRadius: 8, ...style }} />
}

function FlightSkeleton() {
  return (
    <div style={{ background: 'white', border: '1.5px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
        <Skeleton w={180} h={32} />
        <Skeleton w={100} h={28} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
        <Skeleton w={60} h={40} />
        <Skeleton h={2} style={{ flex: 1 }} />
        <Skeleton w={60} h={40} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <Skeleton w={80} h={16} />
        <Skeleton w={80} h={16} />
      </div>
    </div>
  )
}

export default function FlightResult() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const flightNum = (searchParams.get('flight') || '').toUpperCase().replace(/\s/g, '')
  const date      = searchParams.get('date') || ''
  const claimType = searchParams.get('type') || 'delay'
  const isSample  = searchParams.get('sample') === '1'
  const latestRequest = useRef(0)

  const [loading,     setLoading]     = useState(true)
  const [flightData,  setFlightData]  = useState(null)
  const [rights,      setRights]      = useState(null)
  const [searchInput, setSearchInput] = useState(flightNum)
  const [dateInput,   setDateInput]   = useState(date)
  const [flightSource, setFlightSource] = useState('idle')
  const [flightSourceDetail, setFlightSourceDetail] = useState('')
  const [supabaseStatus, setSupabaseStatus] = useState('checking')
  const [supabaseDetail, setSupabaseDetail] = useState('Checking Supabase connectivity…')

  const checkSupabaseHealth = async () => {
    const url = import.meta.env.VITE_SUPABASE_URL
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY

    if (!url || !key || !url.startsWith('http')) {
      setSupabaseStatus('not-configured')
      setSupabaseDetail('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are missing or invalid.')
      return
    }

    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) throw sessionError

      const { error: dbError } = await supabase.from('profiles').select('id').limit(1)
      if (dbError) {
        setSupabaseStatus('reachable')
        setSupabaseDetail(`Connected to Supabase, but the profiles query failed: ${dbError.message}`)
        return
      }

      setSupabaseStatus('connected')
      setSupabaseDetail(session?.user ? `Connected. Signed in as ${session.user.email || session.user.id}` : 'Connected. No active session.')
    } catch (err) {
      setSupabaseStatus('error')
      setSupabaseDetail(err?.message || String(err))
    }
  }

  const showFlight = (flight, source, detail) => {
    setFlightData(flight)
    setRights(calculateRights(flight, effectiveType(flight, claimType)))
    setFlightSource(source)
    setFlightSourceDetail(detail)
    setLoading(false)
  }

  const fetchFlight = async (num, dt, sample = false) => {
    const request = ++latestRequest.current
    setLoading(true)
    setFlightData(null)
    setRights(null)
    setFlightSource('loading')
    setFlightSourceDetail('Fetching flight data…')

    const sampleFlight = sample && getSampleFlight(num)
    if (sampleFlight) {
      showFlight(sampleFlight, 'sample', 'This is an example to show how ClaimAir works, not a real flight.')
      return
    }

    let status = 'unavailable'
    let flight = null
    try {
      const params = new URLSearchParams({ flightNumber: num })
      if (dt) params.set('date', dt)
      const res = await fetch(`/api/flight?${params}`)
      if (res.ok) flight = await res.json()
      else if (res.status === 404 || res.status === 400) status = 'not_found'
    } catch {
      // Network problem — the visitor can still enter the details
    }
    if (request !== latestRequest.current) return // a newer search has started

    if (flight?.departure) {
      const cached = flight._source === 'cache'
      showFlight(flight, cached ? 'cache' : 'live', `${cached ? 'Recently saved' : 'Live'} flight data by ${flight._provider || 'AviationStack'}.`)
      return
    }
    setFlightSource(status)
    setFlightSourceDetail(status === 'not_found' ? 'No matching flight was found.' : 'The flight data service did not respond.')
    setLoading(false)
  }

  useEffect(() => {
    checkSupabaseHealth()
  }, [])

  useEffect(() => {
    setSearchInput(flightNum)
    setDateInput(date)
    if (flightNum) {
      fetchFlight(flightNum, date, isSample)
    } else {
      latestRequest.current++
      setFlightData(null)
      setFlightSource('idle')
      setFlightSourceDetail('')
      setLoading(false)
    }
  }, [flightNum, date, claimType, isSample])

  const handleSearch = () => {
    const num = searchInput.toUpperCase().replace(/[\s-]/g, '')
    if (!num) return
    // Same search again: the address doesn't change, so fetch it directly
    if (num === flightNum && dateInput === date && !isSample) {
      fetchFlight(num, dateInput)
      return
    }
    const params = new URLSearchParams({ flight: num })
    if (dateInput) params.set('date', dateInput)
    params.set('type', claimType)
    navigate(`/flight-result?${params.toString()}`)
  }

  const handleStartClaim = () => {
    const params = new URLSearchParams()
    if (flightData) {
      params.set('flight', flightData.flight?.iata || '')
      params.set('date',   date || '')
      params.set('type',   effectiveType(flightData, claimType))
      params.set('airline', flightData.airline?.iata || '')
      params.set('origin', flightData.departure?.iata || '')
      params.set('dest',   flightData.arrival?.iata || '')
      params.set('delay',  String(flightData.delay_minutes || 0))
      if (rights) {
        params.set('amount',   String(rights.amount))
        params.set('currency', rights.currency)
        params.set('law',      rights.law)
      }
    }
    navigate(`/claim/new?${params.toString()}`)
  }

  return (
    <div className="page-wrapper" style={{ paddingTop: 60, background: 'var(--bg-2)' }}>
      <Navbar />

      <div style={{ maxWidth: 680, margin: '0 auto', padding: '40px 24px 80px' }}>
        {/* Search bar */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            background: 'white', border: '1.5px solid var(--border)',
            borderRadius: 'var(--radius-xl)', padding: '16px 20px', marginBottom: 28,
          }}
        >
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              className="form-input"
              style={{ flex: 2, minWidth: 160 }}
              placeholder="Flight number e.g. 6E741"
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
            />
            <input
              type="date"
              className="form-input"
              style={{ flex: 1, minWidth: 140 }}
              value={dateInput}
              onChange={e => setDateInput(e.target.value)}
            />
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={handleSearch}
              className="btn btn-primary btn-sm btn-ripple"
              style={{ gap: 6, height: 44 }}
            >
              <Search size={15} /> Search
            </motion.button>
          </div>
        </motion.div>

        <div style={{ marginBottom: 20, padding: '14px 16px', background: 'white', border: '1.5px solid var(--border)', borderRadius: 'var(--radius-md)', fontSize: 13, color: 'var(--text)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>Flight data source</div>
              <div style={{ color: flightSource === 'live' || flightSource === 'cache' ? '#059669' : flightSource === 'unavailable' ? '#dc2626' : '#d97706' }}>
                {SOURCE_LABELS[flightSource] || 'Idle'}
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 260 }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>Status detail</div>
              <div>{flightSourceDetail || 'No flight data loaded yet.'}</div>
            </div>
            <div style={{ flex: 1, minWidth: 260 }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>Supabase</div>
              <div style={{ color: supabaseStatus === 'connected' ? '#059669' : supabaseStatus === 'reachable' ? '#d97706' : supabaseStatus === 'not-configured' ? '#d97706' : supabaseStatus === 'error' ? '#dc2626' : '#6b7280' }}>
                {supabaseStatus === 'connected' ? 'Connected' : supabaseStatus === 'reachable' ? 'Reachable' : supabaseStatus === 'not-configured' ? 'Not configured' : supabaseStatus === 'error' ? 'Error' : 'Checking…'}
              </div>
              <div style={{ marginTop: 4 }}>{supabaseDetail}</div>
            </div>
          </div>
        </div>

        {/* Empty state */}
        {!loading && !flightData && !flightNum && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ textAlign: 'center', padding: '60px 24px' }}>
            <div style={{ fontSize: 56, marginBottom: 16 }}>✈</div>
            <h2 style={{ fontFamily: 'Syne', fontSize: 22, marginBottom: 10 }}>Search for a flight</h2>
            <p style={{ color: 'var(--muted)', fontSize: 15 }}>Enter a flight number above to check delay status and compensation.</p>
            <div style={{ marginTop: 20, display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              {SAMPLE_FLIGHTS.slice(0, 4).map(f => (
                <button key={f.flight} onClick={() => navigate(sampleFlightUrl(f))}
                  className="btn btn-secondary btn-sm">{f.flight}</button>
              ))}
            </div>
            <p style={{ fontSize: 12, color: 'var(--muted-2)', marginTop: 10 }}>Try these sample flights</p>
          </motion.div>
        )}

        {/* Skeleton */}
        {loading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <FlightSkeleton />
            <div style={{ background: 'white', border: '1.5px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: 24 }}>
              <Skeleton w={200} h={14} style={{ marginBottom: 12 }} />
              <Skeleton w="100%" h={52} style={{ marginBottom: 12 }} />
              <Skeleton w="100%" h={44} />
            </div>
          </div>
        )}

        {/* Not found: let the visitor enter the details */}
        {!loading && !flightData && flightNum && (
          <ManualFlightForm
            key={`${flightNum}-${date}-${claimType}`}
            flightNumber={flightNum}
            claimType={claimType}
            title={flightSource === 'not_found' ? `We couldn't find ${flightNum}` : "Flight lookup isn't available right now"}
            message={`${flightSource === 'not_found' ? 'Check the flight number and date above, or enter' : 'Try again in a moment, or enter'} the details from your ticket to see what you may be owed.`}
            onSubmit={flight => showFlight(flight, 'manual', 'Based on the details you entered.')}
          />
        )}

        {/* Results */}
        <AnimatePresence>
          {!loading && flightData && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
            >
              <FlightCard flightData={flightData} />
              <RightsCalculator rights={rights} onStartClaim={handleStartClaim} />

              {/* Also check */}
              <div>
                <div style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>
                  Also check for this flight
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                  {[
                    { icon: <Luggage size={16} />, label: 'Baggage issue', type: 'baggage_damage' },
                    { icon: <GitMerge size={16} />, label: 'Missed connection', type: 'missed_connection' },
                    { icon: <Receipt size={16} />, label: 'Expense claim', type: 'delay' },
                  ].map(({ icon, label, type }) => (
                    <motion.button
                      key={type}
                      whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}
                      onClick={() => navigate(`/claim/new?flight=${flightData.flight?.iata}&type=${type}&date=${date}&airline=${flightData.airline?.iata}&origin=${flightData.departure?.iata}&dest=${flightData.arrival?.iata}`)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px',
                        background: 'white', border: '1.5px solid var(--border)',
                        borderRadius: 'var(--radius-md)', cursor: 'pointer', color: 'var(--muted)',
                        fontSize: 13, fontWeight: 500, transition: 'all 0.2s',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--border-2)'; e.currentTarget.style.color = 'var(--text)' }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--muted)' }}
                    >
                      {icon} + {label} <ArrowRight size={13} style={{ marginLeft: 'auto' }} />
                    </motion.button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
