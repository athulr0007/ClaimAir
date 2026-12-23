import React, { useState, useEffect, useRef } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Luggage, GitMerge, Ban, ArrowRight } from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import FlightCard from '../components/FlightCard.jsx'
import RightsCalculator from '../components/RightsCalculator.jsx'
import ManualFlightForm from '../components/ManualFlightForm.jsx'
import { calculateRights } from '../lib/rightsEngine.js'
import { SAMPLE_FLIGHTS, getSampleFlight, sampleFlightUrl } from '../lib/sampleFlights.js'
import { claimUrl } from '../lib/claimLink.js'
import { scanFor } from '../lib/boardingPass.js'
import BoardingPassScan from '../components/BoardingPassScan.jsx'

const SOURCE_LABELS = {
  live: 'Live', cache: 'Live', sample: 'Sample', manual: 'Entered by you',
}

// What happened to the flight decides between delay and cancellation, not what was searched for
const FLEW = ['landed', 'active', 'diverted']
const effectiveType = (flight, type) => {
  if (type === 'delay' && flight?.flight_status === 'cancelled') return 'cancellation'
  if (type === 'cancellation' && FLEW.includes(flight?.flight_status)) return 'delay'
  return type
}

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
    setFlightSourceDetail('')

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
      showFlight(flight, cached ? 'cache' : 'live', `Flight data by ${flight._provider || 'AviationStack'}.`)
      return
    }
    setFlightSource(status)
    setLoading(false)
  }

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

  const startClaim = type => navigate(claimUrl(flightData, type, date, rights?.distanceKm))
  const shownType = effectiveType(flightData, claimType)
  const scan = scanFor(flightNum, date)

  return (
    <div className="page-wrapper" style={{ paddingTop: 60, background: 'var(--bg-2)' }}>
      <Navbar />

      <div style={{ maxWidth: 680, margin: '0 auto', padding: '40px 16px 80px' }}>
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
              aria-label="Flight number"
              placeholder="Flight number e.g. 6E741"
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
            />
            <input
              type="date"
              aria-label="Date of travel"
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
          <div style={{ marginTop: 12 }}><BoardingPassScan claimType={claimType} /></div>
        </motion.div>

        {flightNum && !loading && flightData && (
          <p role="status" style={{ marginBottom: 14, fontSize: 13, color: 'var(--muted)' }}>
            <span className={`badge ${flightSource === 'live' || flightSource === 'cache' ? 'badge-green' : 'badge-amber'}`} style={{ marginRight: 8 }}>{SOURCE_LABELS[flightSource]}</span>
            {flightSourceDetail}
          </p>
        )}

        {/* Empty state */}
        {!loading && !flightData && !flightNum && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ textAlign: 'center', padding: '60px 24px' }}>
            <div style={{ fontSize: 56, marginBottom: 16 }}>✈</div>
            <h1 style={{ fontSize: 22, marginBottom: 10 }}>Search for a flight</h1>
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
            key={`${flightNum}-${date}-${claimType}-${scan?.origin}-${scan?.dest}`}
            flightNumber={flightNum}
            claimType={claimType}
            origin={scan?.origin}
            dest={scan?.dest}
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
              <RightsCalculator rights={rights} onStartClaim={() => startClaim(shownType)} />

              {/* Also check */}
              <div>
                <div style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>
                  Something else went wrong?
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                  {[
                    { icon: <Luggage size={16} />, label: 'Baggage issue', type: 'baggage_damage' },
                    { icon: <GitMerge size={16} />, label: 'Missed connection', type: 'missed_connection' },
                    { icon: <Ban size={16} />, label: 'Denied boarding', type: 'denied_boarding' },
                  ].filter(option => option.type !== shownType).map(({ icon, label, type }) => (
                    <motion.button
                      key={type}
                      whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}
                      onClick={() => startClaim(type)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px',
                        background: 'white', border: '1.5px solid var(--border)',
                        borderRadius: 'var(--radius-md)', cursor: 'pointer', color: 'var(--muted)',
                        fontSize: 13, fontWeight: 500, transition: 'all 0.2s',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--border-2)'; e.currentTarget.style.color = 'var(--text)' }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--muted)' }}
                    >
                      {icon} {label} <ArrowRight size={13} style={{ marginLeft: 'auto' }} />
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
