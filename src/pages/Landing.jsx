import React, { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthContext } from '../App.jsx'
import { motion, useInView } from 'framer-motion'
import {
  Search, Shield, FileText, Send, Plane, ChevronDown,
  Star, ArrowRight, Zap, Clock, AlertTriangle,
  CheckCircle, Twitter, Linkedin, Mail, Globe,
  ExternalLink, RefreshCw, TrendingUp
} from 'lucide-react'
import { useCountUp, useNavScroll } from '../hooks/useScrollAnimation.js'

/* ─── Scroll reveal ─────────────────────────────────────── */
function Reveal({ children, delay = 0, y = 28, style = {} }) {
  const ref    = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-50px 0px' })
  return (
    <motion.div ref={ref} style={style}
      initial={{ opacity: 0, y }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.55, ease: [0.25, 0.46, 0.45, 0.94], delay }}
    >{children}</motion.div>
  )
}

/* ─── Stat pill ─────────────────────────────────────────── */
function StatPill({ value, prefix = '', suffix = '', label, trigger }) {
  const count = useCountUp(value, 2000, trigger)
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '20px 32px', background: 'white',
      borderRadius: 'var(--radius-lg)', border: '1.5px solid var(--border)',
      boxShadow: '0 2px 16px rgba(37,99,235,0.07)', minWidth: 150,
    }}>
      <div style={{ fontFamily: 'JetBrains Mono', fontSize: 28, fontWeight: 700, color: 'var(--blue)', lineHeight: 1 }}>
        {prefix}{count.toLocaleString('en-IN')}{suffix}
      </div>
      <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 6 }}>{label}</div>
    </div>
  )
}

/* ─── Step card ─────────────────────────────────────────── */
function StepCard({ icon: Icon, num, title, desc, delay }) {
  const ref    = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-40px 0px' })
  return (
    <motion.div ref={ref}
      initial={{ rotateY: 90, opacity: 0 }}
      animate={inView ? { rotateY: 0, opacity: 1 } : {}}
      transition={{ duration: 0.55, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
      whileHover={{ y: -6 }}
      style={{
        background: 'white', border: '1.5px solid var(--border)',
        borderRadius: 'var(--radius-lg)', padding: '28px 24px', flex: 1, minWidth: 200,
        transformStyle: 'preserve-3d', cursor: 'default',
        transition: 'border-color 0.2s, box-shadow 0.2s',
        boxShadow: 'var(--shadow-sm)',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--blue)'; e.currentTarget.style.boxShadow = '0 8px 32px rgba(37,99,235,0.12)' }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)' }}
    >
      <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--bg-4)', border: '1px solid var(--blue-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}>
        <Icon size={20} color="var(--blue)" />
      </div>
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--blue)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 8 }}>Step {num}</div>
      <div style={{ fontFamily: 'Syne', fontSize: 16, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>{title}</div>
      <div style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.65 }}>{desc}</div>
    </motion.div>
  )
}

/* ─── Coverage card ─────────────────────────────────────── */
function CoverCard({ icon, title, desc, badge, delay }) {
  const ref    = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-40px 0px' })
  return (
    <motion.div ref={ref}
      initial={{ opacity: 0, y: 36 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay }}
      whileHover={{ y: -6 }}
      style={{
        background: 'white', border: '1.5px solid var(--border)',
        borderRadius: 'var(--radius-lg)', padding: '28px 24px',
        display: 'flex', flexDirection: 'column', gap: 12, cursor: 'default',
        transition: 'border-color 0.2s, box-shadow 0.2s', boxShadow: 'var(--shadow-sm)',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--blue)'; e.currentTarget.style.boxShadow = '0 8px 32px rgba(37,99,235,0.1)' }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)' }}
    >
      <div style={{ fontSize: 30 }}>{icon}</div>
      <div style={{ fontFamily: 'Syne', fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{title}</div>
      <div style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.65 }}>{desc}</div>
      <div style={{ marginTop: 'auto', alignSelf: 'flex-start', padding: '4px 12px', borderRadius: 20, background: 'var(--bg-4)', color: 'var(--blue)', border: '1px solid var(--blue-border)', fontSize: 12, fontWeight: 700 }}>{badge}</div>
    </motion.div>
  )
}

/* ─── Testimonial ───────────────────────────────────────── */
function TestiCard({ name, city, amount, text, delay }) {
  const ref    = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-40px 0px' })
  return (
    <motion.div ref={ref}
      initial={{ opacity: 0, y: 28 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay }}
      style={{ background: 'white', border: '1.5px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '28px', flex: 1, minWidth: 260, boxShadow: 'var(--shadow-sm)' }}
    >
      <div style={{ display: 'flex', gap: 2, marginBottom: 16 }}>
        {Array.from({ length: 5 }).map((_, i) => <Star key={i} size={14} fill="#f59e0b" color="#f59e0b" />)}
      </div>
      <p style={{ fontSize: 14, color: 'var(--text-3)', lineHeight: 1.75, marginBottom: 20 }}>"{text}"</p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: 'white' }}>{name[0]}</div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{name}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>{city}</div>
          </div>
        </div>
        <div style={{ padding: '4px 12px', background: '#f0fdf4', color: '#059669', borderRadius: 20, fontSize: 12, fontWeight: 700, border: '1px solid #bbf7d0' }}>{amount} recovered</div>
      </div>
    </motion.div>
  )
}

/* ─── Live Flights Widget ───────────────────────────────── */
const LIVE_FLIGHTS = [
  { flight: '6E741', from: 'BOM', to: 'DEL', airline: 'IndiGo',   delay: 252, status: 'delayed',   amount: 10000 },
  { flight: 'SG402', from: 'BLR', to: 'HYD', airline: 'SpiceJet', delay: 145, status: 'delayed',   amount: 5000  },
  { flight: 'AI302', from: 'DEL', to: 'LHR', airline: 'Air India', delay: 0,   status: 'cancelled', amount: 10000 },
  { flight: 'UK855', from: 'DEL', to: 'BOM', airline: 'Vistara',   delay: 198, status: 'delayed',   amount: 10000 },
  { flight: 'QP101', from: 'BOM', to: 'BLR', airline: 'Akasa Air', delay: 87,  status: 'delayed',   amount: 5000  },
  { flight: 'G8263', from: 'MAA', to: 'DEL', airline: 'GoFirst',   delay: 0,   status: 'cancelled', amount: 10000 },
]

function LiveFlightsWidget() {
  const ref      = useRef(null)
  const inView   = useInView(ref, { once: true, margin: '-60px 0px' })
  const navigate = useNavigate()
  const [spin, setSpin] = useState(false)
  const handleRefresh = () => { setSpin(true); setTimeout(() => setSpin(false), 900) }

  return (
    <section ref={ref} style={{ padding: '80px 0', background: 'var(--bg-2)' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 24px' }}>
        <motion.div initial={{ opacity: 0, y: 24 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.5 }}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}
        >
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 14px', borderRadius: 999, background: '#fef2f2', border: '1px solid #fecaca', marginBottom: 12 }}>
              <motion.div animate={{ scale: [1, 1.4, 1] }} transition={{ repeat: Infinity, duration: 1.5 }}
                style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--red)' }} />
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--red)' }}>LIVE DISRUPTIONS</span>
            </div>
            <h2 style={{ fontFamily: 'Syne', fontSize: 'clamp(24px,3.5vw,38px)', fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>
              Flights disrupted right now
            </h2>
            <p style={{ fontSize: 15, color: 'var(--muted)' }}>Click any flight to check if you're owed compensation</p>
          </div>
          <button onClick={handleRefresh}
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px', borderRadius: 8, border: '1.5px solid var(--border)', background: 'white', color: 'var(--muted)', fontSize: 13, fontWeight: 500, cursor: 'pointer', boxShadow: 'var(--shadow-sm)' }}
          >
            <RefreshCw size={14} style={{ animation: spin ? 'spin 0.8s linear' : 'none' }} />
            Refresh
          </button>
        </motion.div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {LIVE_FLIGHTS.map((f, i) => (
            <motion.div key={f.flight}
              initial={{ opacity: 0, x: -20 }}
              animate={inView ? { opacity: 1, x: 0 } : {}}
              transition={{ duration: 0.38, delay: i * 0.07 }}
              whileHover={{ scale: 1.006 }}
              onClick={() => navigate(`/flight-result?flight=${f.flight}&type=${f.status === 'cancelled' ? 'cancellation' : 'delay'}`)}
              style={{
                background: 'white', border: '1.5px solid var(--border)',
                borderRadius: 'var(--radius-lg)', padding: '16px 20px',
                display: 'flex', alignItems: 'center', gap: 16, cursor: 'pointer',
                transition: 'border-color 0.18s, box-shadow 0.18s', flexWrap: 'wrap',
                boxShadow: 'var(--shadow-sm)',
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--blue)'; e.currentTarget.style.boxShadow = '0 4px 20px rgba(37,99,235,0.1)' }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)' }}
            >
              {/* Airline code badge */}
              <div style={{ width: 42, height: 42, borderRadius: 10, background: 'var(--bg-4)', border: '1px solid var(--blue-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Syne', fontSize: 11, fontWeight: 800, color: 'var(--blue)', flexShrink: 0 }}>
                {f.flight.slice(0, 2)}
              </div>

              {/* Flight + airline */}
              <div style={{ minWidth: 120 }}>
                <div style={{ fontFamily: 'JetBrains Mono', fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{f.flight}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>{f.airline}</div>
              </div>

              {/* Route */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 160 }}>
                <span style={{ fontFamily: 'Syne', fontSize: 17, fontWeight: 800, color: 'var(--text)' }}>{f.from}</span>
                <div style={{ flex: 1, position: 'relative', height: 20, minWidth: 60 }}>
                  <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 1.5, background: 'var(--border-2)', borderRadius: 99 }} />
                  <div style={{ position: 'absolute', animation: 'fly 2.5s ease-in-out infinite alternate', top: '50%', transform: 'translateY(-50%)' }}>
                    <Plane size={14} color="var(--blue)" fill="var(--blue)" />
                  </div>
                </div>
                <span style={{ fontFamily: 'Syne', fontSize: 17, fontWeight: 800, color: 'var(--text)' }}>{f.to}</span>
              </div>

              {/* Status badge */}
              {f.status === 'cancelled' ? (
                <span style={{ padding: '5px 12px', borderRadius: 20, background: '#fef2f2', color: '#dc2626', fontSize: 12, fontWeight: 700, border: '1px solid #fecaca', display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
                  <AlertTriangle size={11} /> Cancelled
                </span>
              ) : (
                <span style={{ padding: '5px 12px', borderRadius: 20, background: '#fffbeb', color: '#d97706', fontSize: 12, fontWeight: 700, border: '1px solid #fde68a', display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
                  <Clock size={11} /> Delayed {Math.floor(f.delay / 60)}h {f.delay % 60}m
                </span>
              )}

              {/* Claimable */}
              <div style={{ textAlign: 'right', minWidth: 110, flexShrink: 0 }}>
                <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 2 }}>Claimable</div>
                <div style={{ fontFamily: 'JetBrains Mono', fontSize: 16, fontWeight: 700, color: 'var(--blue)' }}>
                  ₹{f.amount.toLocaleString('en-IN')}
                </div>
              </div>

              {/* CTA */}
              <motion.button whileTap={{ scale: 0.96 }}
                onClick={e => { e.stopPropagation(); navigate(`/flight-result?flight=${f.flight}&type=${f.status === 'cancelled' ? 'cancellation' : 'delay'}`) }}
                style={{ padding: '9px 20px', borderRadius: 8, background: 'var(--blue)', color: 'white', border: 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer', flexShrink: 0, boxShadow: 'var(--shadow-blue)' }}
              >Claim →</motion.button>
            </motion.div>
          ))}
        </div>

        <motion.p initial={{ opacity: 0 }} animate={inView ? { opacity: 1 } : {}} transition={{ delay: 0.6 }}
          style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: 'var(--muted-2)' }}
        >
          Sample disruption data shown · Connect AviationStack API key for live real-time data
        </motion.p>
      </div>
    </section>
  )
}

/* ─── Marquee ───────────────────────────────────────────── */
const TICKER = [
  'Just now — Priya S. claimed ₹10,000 from IndiGo',
  '2 min ago — Rahul K. claimed ₹8,000 from SpiceJet',
  '5 min ago — Anjali M. claimed ₹1,20,000 from Air India',
  '8 min ago — Vikram P. claimed €400 from Air France',
  '12 min ago — Sneha T. claimed ₹10,000 from Vistara',
  '18 min ago — Arjun R. claimed ₹5,000 from Akasa Air',
]

const CHIPS = ['Delay', 'Cancellation', 'Baggage Damage', 'Baggage Lost', 'Denied Boarding']

export default function Landing() {
  const navigate = useNavigate()

  const { user, profile, signOut } = useAuthContext()
  const scrolled    = useNavScroll()
  const statsRef    = useRef(null)
  const statsInView = useInView(statsRef, { once: true })
  const [flight,    setFlight]    = useState('')
  const [date,      setDate]      = useState('')
  const [claimType, setClaimType] = useState('Delay')

  const typeMap = { 'Delay': 'delay', 'Cancellation': 'cancellation', 'Baggage Damage': 'baggage_damage', 'Baggage Lost': 'baggage_lost', 'Denied Boarding': 'denied_boarding' }

  const handleCheck = () => {
    const p = new URLSearchParams()
    if (flight) p.set('flight', flight.toUpperCase().replace(/\s/g, ''))
    if (date)   p.set('date', date)
    p.set('type', typeMap[claimType] || 'delay')
    navigate(`/flight-result?${p.toString()}`)
  }

  const words = ['Was', 'your', 'flight', 'disrupted?']

  return (
    <div style={{ background: 'var(--bg)' }}>

      {/* ── NAVBAR ── */}
      <nav style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000,
        padding: '0 32px', height: 64,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: scrolled ? 'rgba(255,255,255,0.97)' : 'rgba(255,255,255,0.9)',
        backdropFilter: 'blur(16px)',
        borderBottom: scrolled ? '1px solid var(--border)' : '1px solid transparent',
        boxShadow: scrolled ? 'var(--shadow-sm)' : 'none',
        transition: 'all 0.3s ease',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 32, height: 32, background: 'var(--blue)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 10px rgba(37,99,235,0.35)' }}>
            <Plane size={16} color="white" fill="white" />
          </div>
          <span style={{ fontFamily: 'Syne', fontWeight: 800, fontSize: 19, color: 'var(--text)' }}>ClaimAir</span>
        </div>
        <div style={{ display: 'flex', gap: 2, alignItems: 'center' }} className="desk-nav">
          {[['Home', '/'], ['How it works', '/#how-it-works'], ['Check Flight', '/flight-result'], ['My Claims', '/my-claims']].map(([l, h]) => (
            <a key={l} href={h} style={{ padding: '6px 14px', borderRadius: 8, fontSize: 14, fontWeight: 500, color: 'var(--muted)', textDecoration: 'none', transition: 'all 0.15s' }}
              onMouseEnter={e => { e.currentTarget.style.color = 'var(--text)'; e.currentTarget.style.background = 'var(--bg-2)' }}
              onMouseLeave={e => { e.currentTarget.style.color = 'var(--muted)'; e.currentTarget.style.background = 'transparent' }}
            >{l}</a>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {user ? (
            <>
              <button
                onClick={async () => {
                  await signOut()
                  navigate('/')
                }}
                className="btn btn-secondary btn-sm"
              >
                Sign out
              </button>

              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: 'var(--blue)',
                  color: 'white',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: 13,
                }}
              >
                {profile?.full_name?.[0] || user.email?.[0]?.toUpperCase()}
              </div>
            </>
          ) : (
            <a
              href="/login"
              className="btn btn-secondary btn-sm"
              style={{ textDecoration: 'none' }}
            >
              Sign in
            </a>
          )}

          <a
            href="/flight-result"
            className="btn btn-primary btn-sm btn-ripple"
            style={{ textDecoration: 'none', borderRadius: 999 }}
          >
            Check flight
          </a>
        </div>
      </nav>

      {/* ── HERO ── */}
      <section style={{
        minHeight: '100vh', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        padding: '120px 24px 80px', position: 'relative', overflow: 'hidden',
        textAlign: 'center',
        background: 'linear-gradient(175deg, #eef4ff 0%, #f8faff 45%, #ffffff 100%)',
      }}>
        {/* Grid */}
        <div style={{ position: 'absolute', inset: 0, backgroundImage: `linear-gradient(rgba(37,99,235,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(37,99,235,0.04) 1px, transparent 1px)`, backgroundSize: '48px 48px' }} />
        {/* Soft blue ellipse */}
        <div style={{ position: 'absolute', top: '0%', left: '50%', transform: 'translateX(-50%)', width: 800, height: 500, borderRadius: '0 0 50% 50%', background: 'radial-gradient(ellipse, rgba(37,99,235,0.06) 0%, transparent 70%)', pointerEvents: 'none' }} />

        <div style={{ position: 'relative', zIndex: 1, maxWidth: 740, width: '100%' }}>
          {/* Badge */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 18px', borderRadius: 999, background: 'var(--bg-4)', border: '1.5px solid var(--blue-border)', fontSize: 13, fontWeight: 700, color: 'var(--blue)', marginBottom: 30 }}
          >
            <Zap size={13} fill="var(--blue)" /> Free to use · No lawyers needed · 2 minutes
          </motion.div>

          {/* Headline */}
          <h1 style={{ fontSize: 'clamp(42px, 7vw, 76px)', fontFamily: 'Syne', fontWeight: 800, lineHeight: 1.08, marginBottom: 24, color: 'var(--text)' }}>
            {words.map((word, i) => (
              <motion.span key={i}
                initial={{ y: 60, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.1 + i * 0.1, duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
                style={{ display: 'inline-block', marginRight: 14, color: word === 'disrupted?' ? 'var(--blue)' : 'var(--text)' }}
              >{word}</motion.span>
            ))}
          </h1>

          {/* Sub */}
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.5 }}
            style={{ fontSize: 19, color: 'var(--muted)', lineHeight: 1.65, marginBottom: 40, maxWidth: 520, margin: '0 auto 40px' }}
          >
            Check your compensation rights in 30 seconds. We generate your legal claim letter — completely free.
          </motion.p>

          {/* Stats */}
          <motion.div ref={statsRef} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.75 }}
            style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 44 }}
          >
            <StatPill prefix="₹" value={12400} label="avg. recovered" trigger={statsInView} />
            <StatPill value={94}   suffix="%" label="success rate"  trigger={statsInView} />
            <StatPill value={2400} suffix="+" label="claims filed"  trigger={statsInView} />
          </motion.div>

          {/* Search card */}
          <motion.div initial={{ opacity: 0, y: 36 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.88, duration: 0.55 }}
            style={{ background: 'white', border: '1.5px solid var(--border)', borderRadius: 'var(--radius-xl)', padding: '24px', boxShadow: '0 8px 40px rgba(37,99,235,0.09)' }}
          >
            <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
              <input value={flight} onChange={e => setFlight(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleCheck()}
                placeholder="Flight no. e.g. 6E741, AI302" className="form-input" style={{ flex: 2, minWidth: 180 }} />
              <input type="date" value={date} onChange={e => setDate(e.target.value)} className="form-input" style={{ flex: 1, minWidth: 140 }} />
              <motion.button whileTap={{ scale: 0.97 }} onClick={handleCheck}
                className="btn btn-primary btn-ripple"
                style={{ padding: '0 28px', height: 46, fontSize: 15, fontWeight: 700, borderRadius: 'var(--radius-md)', gap: 8, whiteSpace: 'nowrap' }}
              >Check now <ArrowRight size={16} /></motion.button>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {CHIPS.map(chip => (
                <button key={chip} onClick={() => setClaimType(chip)}
                  style={{
                    padding: '5px 14px', borderRadius: 999, fontSize: 13, cursor: 'pointer', transition: 'all 0.18s',
                    background: claimType === chip ? 'var(--blue)' : 'var(--bg-2)',
                    color: claimType === chip ? 'white' : 'var(--muted)',
                    border: claimType === chip ? '1px solid transparent' : '1px solid var(--border)',
                    fontWeight: claimType === chip ? 700 : 500,
                  }}
                >{chip}</button>
              ))}
            </div>
          </motion.div>

          {/* Demo chips */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }}
            style={{ marginTop: 16, display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}
          >
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Try demo:</span>
            {['6E741', 'SG158', 'UK955'].map(f => (
              <button key={f} onClick={() => { setFlight(f); navigate(`/flight-result?flight=${f}&type=delay`) }}
                style={{ padding: '3px 10px', borderRadius: 6, border: '1.5px solid var(--blue-border)', background: 'var(--bg-4)', color: 'var(--blue)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'JetBrains Mono' }}
              >{f}</button>
            ))}
          </motion.div>
        </div>

        <motion.div animate={{ y: [0, 9, 0] }} transition={{ repeat: Infinity, duration: 1.8 }}
          style={{ position: 'absolute', bottom: 36, left: '50%', transform: 'translateX(-50%)', opacity: 0.3 }}
        ><ChevronDown size={26} color="var(--text)" /></motion.div>
      </section>

      {/* ── TRUST MARQUEE ── */}
      <div style={{ background: 'var(--bg-4)', borderTop: '1px solid var(--blue-border)', borderBottom: '1px solid var(--blue-border)', padding: '13px 0', overflow: 'hidden' }}>
        <div className="marquee-track">
          {[...TICKER, ...TICKER].map((item, i) => (
            <span key={i} style={{ whiteSpace: 'nowrap', padding: '0 32px', fontSize: 13, color: 'var(--text-3)', fontWeight: 500 }}>
              <CheckCircle size={13} color="var(--green)" style={{ marginRight: 6, verticalAlign: 'middle' }} />
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* ── HOW IT WORKS ── */}
      <section id="how-it-works" style={{ padding: '100px 24px', background: 'var(--bg-2)' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <Reveal style={{ textAlign: 'center', marginBottom: 60 }}>
            <div style={{ display: 'inline-flex', padding: '5px 16px', borderRadius: 999, background: 'var(--bg-4)', border: '1px solid var(--blue-border)', color: 'var(--blue)', fontSize: 12, fontWeight: 700, marginBottom: 16 }}>SIMPLE PROCESS</div>
            <h2 style={{ fontFamily: 'Syne', fontSize: 'clamp(28px,4vw,44px)', fontWeight: 800, color: 'var(--text)', marginBottom: 12 }}>Claim what you're owed in 4 steps</h2>
            <p style={{ fontSize: 17, color: 'var(--muted)' }}>Takes 2 minutes. Works on any device. No lawyers needed.</p>
          </Reveal>
          <Reveal style={{ marginBottom: 12 }}><StepLine /></Reveal>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <StepCard delay={0}    num={1} icon={Search}   title="Enter your flight"    desc="Flight number + date. We automatically look up disruption details." />
            <StepCard delay={0.12} num={2} icon={Shield}   title="We check your rights" desc="Our engine applies DGCA, EU261, or Montreal Convention rules." />
            <StepCard delay={0.24} num={3} icon={FileText} title="Generate your letter" desc="AI writes a formal legal claim letter citing exact law clauses." />
            <StepCard delay={0.36} num={4} icon={Send}     title="Send & track"         desc="Email it to the airline. Track your claim in the dashboard." />
          </div>
        </div>
      </section>

      {/* ── LIVE FLIGHTS ── */}
      <LiveFlightsWidget />

      {/* ── COVERAGE ── */}
      <section style={{ padding: '100px 24px', background: 'var(--bg)' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <Reveal style={{ textAlign: 'center', marginBottom: 60 }}>
            <div style={{ display: 'inline-flex', padding: '5px 16px', borderRadius: 999, background: 'var(--bg-4)', border: '1px solid var(--blue-border)', color: 'var(--blue)', fontSize: 12, fontWeight: 700, marginBottom: 16 }}>FULL COVERAGE</div>
            <h2 style={{ fontFamily: 'Syne', fontSize: 'clamp(28px,4vw,44px)', fontWeight: 800, color: 'var(--text)', marginBottom: 12 }}>Every disruption covered</h2>
            <p style={{ fontSize: 17, color: 'var(--muted)' }}>We know every rule airlines don't want you to know.</p>
          </Reveal>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
            <CoverCard delay={0}    icon="✈" title="Flight delay"     badge="Up to ₹10,000"        desc="3h+ domestic delay? DGCA entitles you to ₹10,000 in compensation." />
            <CoverCard delay={0.08} icon="✕" title="Cancellation"     badge="Full refund + ₹10,000" desc="Airlines must refund you AND pay compensation when they cancel." />
            <CoverCard delay={0.16} icon="🧳" title="Baggage damage"  badge="Up to ₹1.4 lakh"       desc="Lost or damaged bag on international flights? Montreal Convention covers you." />
            <CoverCard delay={0.24} icon="🚫" title="Denied boarding" badge="Up to ₹20,000"         desc="Bumped due to overbooking? Airlines must compensate — it's the law." />
          </div>
        </div>
      </section>

      {/* ── TESTIMONIALS ── */}
      <section style={{ padding: '100px 24px', background: 'var(--bg-2)' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <Reveal style={{ textAlign: 'center', marginBottom: 60 }}>
            <h2 style={{ fontFamily: 'Syne', fontSize: 'clamp(28px,4vw,44px)', fontWeight: 800, color: 'var(--text)', marginBottom: 12 }}>Trusted by Indian travelers</h2>
            <p style={{ fontSize: 17, color: 'var(--muted)' }}>Real passengers, real results.</p>
          </Reveal>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <TestiCard delay={0}   name="Priya Sharma" city="Mumbai"    amount="₹10,000" text="Got ₹10,000 from IndiGo after a 4h delay. The letter was ready in 2 minutes. Airline responded in 8 days — couldn't believe how easy it was." />
            <TestiCard delay={0.1} name="Rahul Khanna" city="Delhi"     amount="₹18,000" text="SpiceJet cancelled my flight 2 hours before. ClaimAir generated the letter and I had my refund + ₹8,000 within 3 weeks." />
            <TestiCard delay={0.2} name="Anjali Mehta" city="Bangalore" amount="₹1.2L"   text="My suitcase was destroyed on a London flight. Had no idea I could claim ₹1.4 lakh. This app made the process incredibly simple." />
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <Reveal>
        <section style={{ padding: '90px 24px', background: 'linear-gradient(135deg, #1d4ed8 0%, var(--blue) 60%, #60a5fa 100%)', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: -100, right: -100, width: 400, height: 400, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', pointerEvents: 'none' }} />
          <div style={{ position: 'relative', maxWidth: 600, margin: '0 auto' }}>
            <h2 style={{ fontFamily: 'Syne', fontSize: 'clamp(28px,4vw,48px)', fontWeight: 800, color: 'white', marginBottom: 16, lineHeight: 1.15 }}>Ready to claim what you're owed?</h2>
            <p style={{ fontSize: 17, color: 'rgba(255,255,255,0.8)', marginBottom: 36 }}>Join thousands of Indian travelers who've recovered their compensation.</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <motion.a whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} href="/flight-result"
                style={{ padding: '14px 32px', borderRadius: 'var(--radius-lg)', background: 'white', color: 'var(--blue)', fontSize: 15, fontWeight: 700, textDecoration: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.15)' }}
              >Check my flight</motion.a>
              <motion.a whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} href="#how-it-works"
                style={{ padding: '14px 32px', borderRadius: 'var(--radius-lg)', background: 'transparent', color: 'white', fontSize: 15, fontWeight: 600, textDecoration: 'none', border: '2px solid rgba(255,255,255,0.45)' }}
              >See how it works</motion.a>
            </div>
          </div>
        </section>
      </Reveal>

      {/* ── FOOTER ── */}
      <footer style={{ background: '#0f172a', color: 'white', padding: '72px 0 0' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 32px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 48, marginBottom: 60 }}>

            {/* Brand */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                <div style={{ width: 36, height: 36, background: 'var(--blue)', borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Plane size={18} color="white" fill="white" />
                </div>
                <span style={{ fontFamily: 'Syne', fontWeight: 800, fontSize: 20 }}>ClaimAir</span>
              </div>
              <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.5)', lineHeight: 1.7, maxWidth: 230, marginBottom: 24 }}>
                Your flight. Your rights. Your money. We help passengers reclaim what airlines legally owe them.
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
                {[[<Twitter size={15}/>, '#'], [<Linkedin size={15}/>, '#'], [<Mail size={15}/>, 'mailto:hello@claimair.com']].map(([icon, href], i) => (
                  <a key={i} href={href} style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.55)', textDecoration: 'none', transition: 'all 0.18s' }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--blue)'; e.currentTarget.style.color = 'white' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.07)'; e.currentTarget.style.color = 'rgba(255,255,255,0.55)' }}
                  >{icon}</a>
                ))}
              </div>
            </div>

            {/* Claim types */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 20 }}>Claim Types</div>
              {['Flight Delay', 'Cancellation', 'Baggage Damage', 'Baggage Lost', 'Denied Boarding', 'Missed Connection'].map(l => (
                <a key={l} href="/flight-result" style={{ display: 'block', fontSize: 14, color: 'rgba(255,255,255,0.55)', marginBottom: 11, textDecoration: 'none', transition: 'color 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.color = 'white'}
                  onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.55)'}
                >{l}</a>
              ))}
            </div>

            {/* Legal */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 20 }}>Legal Resources</div>
              {[['DGCA AirSewa Portal', 'https://airsewa.gov.in', true], ['EU261 Regulation', 'https://europa.eu/youreurope/citizens/travel/passenger-rights/air/', true], ['Montreal Convention', 'https://www.icao.int', true], ['Consumer Forum India', 'https://consumerhelpline.gov.in', true], ['Know Your Rights', '/flight-result', false]].map(([label, href, ext]) => (
                <a key={label} href={href} target={ext ? '_blank' : undefined} rel={ext ? 'noreferrer' : undefined}
                  style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 14, color: 'rgba(255,255,255,0.55)', marginBottom: 11, textDecoration: 'none', transition: 'color 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.color = 'white'}
                  onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.55)'}
                >{label}{ext && <ExternalLink size={11} />}</a>
              ))}
            </div>

            {/* Company + Contact */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 20 }}>Company</div>
              {['About', 'Privacy Policy', 'Terms of Use', 'Blog', 'Contact'].map(l => (
                <a key={l} href="#" style={{ display: 'block', fontSize: 14, color: 'rgba(255,255,255,0.55)', marginBottom: 11, textDecoration: 'none', transition: 'color 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.color = 'white'}
                  onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.55)'}
                >{l}</a>
              ))}
              <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'rgba(255,255,255,0.4)' }}><Mail size={13} /> hello@claimair.com</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'rgba(255,255,255,0.4)' }}><Globe size={13} /> claimair.com</div>
              </div>
            </div>
          </div>

          {/* Laws strip */}
          <div style={{ padding: '20px 0', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.28)', marginBottom: 12, textAlign: 'center', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Applicable Regulations</div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              {['DGCA CAR Series M', 'EU Regulation 261/2004', 'Montreal Convention 1999', 'US DOT 14 CFR Part 250'].map(law => (
                <span key={law} style={{ padding: '5px 14px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.1)', fontSize: 12, color: 'rgba(255,255,255,0.4)', fontWeight: 500 }}>{law}</span>
              ))}
            </div>
          </div>

          {/* Bottom */}
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', padding: '22px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.3)' }}>© 2025 ClaimAir. All rights reserved.</span>
            <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.3)' }}>Built to fight for passengers ✈</span>
          </div>
        </div>
      </footer>

      <style>{`@media(max-width:768px){.desk-nav{display:none!important;}}`}</style>
    </div>
  )
}

function StepLine() {
  const ref    = useRef(null)
  const inView = useInView(ref, { once: true })
  return (
    <div ref={ref} style={{ height: 2, background: 'var(--border)', borderRadius: 999, marginBottom: 20, overflow: 'hidden' }}>
      <motion.div initial={{ width: 0 }} animate={inView ? { width: '100%' } : {}} transition={{ duration: 1.2, ease: 'easeInOut', delay: 0.2 }}
        style={{ height: '100%', background: 'linear-gradient(90deg, var(--blue), #60a5fa)', borderRadius: 999 }} />
    </div>
  )
}
