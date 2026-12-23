import React, { useState, useEffect } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Luggage, GitMerge, Receipt, ArrowRight } from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import FlightCard from '../components/FlightCard.jsx'
import RightsCalculator from '../components/RightsCalculator.jsx'
import { calculateRights, getApplicableLaw } from '../lib/rightsEngine.js'
import { supabase } from '../lib/supabase.js'

/* ── Mock flight data ── */
const MOCK_FLIGHTS = {
  '6E741': { flight: { iata: '6E741', number: '741' }, airline: { name: 'IndiGo', iata: '6E' }, departure: { airport: 'Chhatrapati Shivaji Maharaj Intl', iata: 'BOM', scheduled: '2025-04-25T06:30:00+05:30', actual: '2025-04-25T10:42:00+05:30', delay: 252 }, arrival: { airport: 'Indira Gandhi Intl', iata: 'DEL', scheduled: '2025-04-25T08:45:00+05:30', actual: '2025-04-25T12:58:00+05:30' }, flight_status: 'landed', delay_minutes: 252 },
  'AI302': { flight: { iata: 'AI302', number: '302' }, airline: { name: 'Air India', iata: 'AI' }, departure: { airport: 'Indira Gandhi Intl', iata: 'DEL', scheduled: '2025-04-25T22:15:00+05:30', actual: '2025-04-25T22:15:00+05:30', delay: 0 }, arrival: { airport: 'London Heathrow', iata: 'LHR', scheduled: '2025-04-26T04:30:00+00:00', actual: '2025-04-26T04:30:00+00:00' }, flight_status: 'landed', delay_minutes: 0 },
  'SG158': { flight: { iata: 'SG158', number: '158' }, airline: { name: 'SpiceJet', iata: 'SG' }, departure: { airport: 'Kempegowda Intl', iata: 'BLR', scheduled: '2025-04-25T14:00:00+05:30', actual: null, delay: null }, arrival: { airport: 'Chennai Intl', iata: 'MAA' }, flight_status: 'cancelled', delay_minutes: 0 },
  'UK955': { flight: { iata: 'UK955', number: '955' }, airline: { name: 'Vistara', iata: 'UK' }, departure: { airport: 'Indira Gandhi Intl', iata: 'DEL', scheduled: '2025-04-25T09:00:00+05:30', actual: '2025-04-25T12:15:00+05:30', delay: 195 }, arrival: { airport: 'Rajiv Gandhi Intl', iata: 'HYD' }, flight_status: 'landed', delay_minutes: 195 },
}

const generateMockFlight = (flightNum) => {
  const delay = Math.floor(Math.random() * 240) + 30
  const iata  = flightNum.slice(0, 2).toUpperCase()
  const num   = flightNum.slice(2)
  return {
    flight: { iata: flightNum, number: num },
    airline: { name: iata === '6E' ? 'IndiGo' : iata === 'AI' ? 'Air India' : iata === 'SG' ? 'SpiceJet' : 'Airline', iata },
    departure: { airport: 'Origin Airport', iata: 'BOM', scheduled: new Date().toISOString(), actual: new Date(Date.now() + delay * 60000).toISOString(), delay },
    arrival:   { airport: 'Destination Airport', iata: 'DEL' },
    flight_status: 'landed',
    delay_minutes: delay,
  }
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

  const [loading,     setLoading]     = useState(true)
  const [flightData,  setFlightData]  = useState(null)
  const [error,       setError]       = useState(null)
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

  const fetchFlight = async (num, dt) => {
    setLoading(true)
    setError(null)
    setFlightData(null)
    setRights(null)
    setFlightSource('loading')
    setFlightSourceDetail('Fetching flight data…')

    await new Promise(r => setTimeout(r, 1400)) // shimmer delay

    try {
      const params = new URLSearchParams({ flightNumber: num, date: dt })
      let data = null

      try {
        const res = await fetch(`/api/flight?${params}`)
        if (res.ok) {
          const json = await res.json()
          if (!json.error) data = json
        }
      } catch {
        // API route unavailable locally — use demo data
      }

      if (!data) {
        data = MOCK_FLIGHTS[num] || generateMockFlight(num || 'XX000')
        setFlightSource('mock')
        setFlightSourceDetail('Using demo flight data because the live route did not return usable data.')
      } else {
        const source = data._source || 'unknown'
        const detailMap = {
          live: `Live flight data by ${data._provider || 'AviationStack'}.`,
          cache: `Recently saved flight data by ${data._provider || 'AviationStack'}.`,
          mock: 'Using demo flight data because no flight data key is configured.',
          mock_error: `Using demo flight data after an API error: ${data._error || 'unknown error'}`,
          mock_not_found: 'Using demo flight data because the live API returned no matching flight.',
        }
        setFlightSource(source)
        setFlightSourceDetail(detailMap[source] || 'Using fallback flight data.')
      }

      setFlightData(data)
      const r = calculateRights(data, claimType)
      setRights(r)
    } catch (e) {
      setError('Could not fetch flight data. Showing demo data.')
      const mock = MOCK_FLIGHTS[num] || generateMockFlight(num || 'XX000')
      setFlightData(mock)
      setFlightSource('mock')
      setFlightSourceDetail('Using demo flight data after an unexpected error.')
      setRights(calculateRights(mock, claimType))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    checkSupabaseHealth()
  }, [])

  useEffect(() => {
    if (flightNum) fetchFlight(flightNum, date)
    else setLoading(false)
  }, [flightNum, date, claimType])

  const handleSearch = () => {
    const params = new URLSearchParams()
    if (searchInput) params.set('flight', searchInput.toUpperCase().replace(/\s/g, ''))
    if (dateInput)   params.set('date', dateInput)
    params.set('type', claimType)
    navigate(`/flight-result?${params.toString()}`)
    fetchFlight(searchInput.toUpperCase().replace(/\s/g, ''), dateInput)
  }

  const handleStartClaim = () => {
    const params = new URLSearchParams()
    if (flightData) {
      params.set('flight', flightData.flight?.iata || '')
      params.set('date',   date || '')
      params.set('type',   claimType)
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

        {/* Error banner */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              style={{ padding: '10px 16px', background: 'var(--amber-bg)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 'var(--radius-md)', fontSize: 13, color: 'var(--amber)', marginBottom: 20 }}
            >
              ⚠ {error}
            </motion.div>
          )}
        </AnimatePresence>

        <div style={{ marginBottom: 20, padding: '14px 16px', background: 'white', border: '1.5px solid var(--border)', borderRadius: 'var(--radius-md)', fontSize: 13, color: 'var(--text)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>Flight data source</div>
              <div style={{ color: flightSource === 'live' || flightSource === 'cache' ? '#059669' : flightSource === 'error' ? '#dc2626' : '#d97706' }}>
                {flightSource === 'live' ? 'Live' : flightSource === 'cache' ? 'Cached' : flightSource === 'mock' || flightSource === 'mock_error' || flightSource === 'mock_not_found' ? 'Demo fallback' : flightSource === 'loading' ? 'Loading…' : 'Idle'}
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
              {['6E741', 'AI302', 'SG158', 'UK955'].map(f => (
                <button key={f} onClick={() => { setSearchInput(f); navigate(`/flight-result?flight=${f}&type=${claimType}`) }}
                  className="btn btn-secondary btn-sm">{f}</button>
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
