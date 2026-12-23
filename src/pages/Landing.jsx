import React, { useState, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion, useInView } from 'framer-motion'
import { Search, Shield, FileText, Send, Plane, ChevronDown, ArrowRight, Zap, Clock, AlertTriangle, ExternalLink } from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import BoardingPassScan from '../components/BoardingPassScan.jsx'
import { CLAIM_TYPE_LABELS } from '../lib/rightsEngine.js'
import { SAMPLE_FLIGHTS, sampleFlightUrl } from '../lib/sampleFlights.js'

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

/* ─── Sample Flights Widget ─────────────────────────────── */
function SampleFlightsWidget() {
  const ref      = useRef(null)
  const inView   = useInView(ref, { once: true, margin: '-60px 0px' })
  const navigate = useNavigate()

  return (
    <section ref={ref} style={{ padding: '80px 0', background: 'var(--bg-2)' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 24px' }}>
        <motion.div initial={{ opacity: 0, y: 24 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.5 }}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}
        >
          <div>
            <div style={{ display: 'inline-flex', padding: '4px 14px', borderRadius: 999, background: 'var(--bg-4)', border: '1px solid var(--blue-border)', marginBottom: 12 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--blue)' }}>SAMPLE FLIGHTS</span>
            </div>
            <h2 style={{ fontFamily: 'Syne', fontSize: 'clamp(24px,3.5vw,38px)', fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>
              See what a claim could be worth
            </h2>
            <p style={{ fontSize: 15, color: 'var(--muted)' }}>These are examples. Click one to see how ClaimAir works.</p>
          </div>
        </motion.div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {SAMPLE_FLIGHTS.map((f, i) => (
            <motion.div key={f.flight}
              initial={{ opacity: 0, x: -20 }}
              animate={inView ? { opacity: 1, x: 0 } : {}}
              transition={{ duration: 0.38, delay: i * 0.07 }}
              whileHover={{ scale: 1.006 }}
              onClick={() => navigate(sampleFlightUrl(f))}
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
                <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 2 }}>You could ask for</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--blue)' }}>
                  {f.worth}
                </div>
              </div>

              {/* CTA */}
              <motion.button whileTap={{ scale: 0.96 }}
                onClick={e => { e.stopPropagation(); navigate(sampleFlightUrl(f)) }}
                style={{ padding: '9px 20px', borderRadius: 8, background: 'var(--blue)', color: 'white', border: 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer', flexShrink: 0 }}
              >See why</motion.button>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  )
}

const CHIPS = ['Delay', 'Cancellation', 'Baggage Damage', 'Baggage Lost', 'Denied Boarding', 'Missed Connection']

export default function Landing() {
  const navigate = useNavigate()

  const [flight,    setFlight]    = useState('')
  const [date,      setDate]      = useState('')
  const [claimType, setClaimType] = useState('Delay')

  const typeMap = { 'Delay': 'delay', 'Cancellation': 'cancellation', 'Baggage Damage': 'baggage_damage', 'Baggage Lost': 'baggage_lost', 'Denied Boarding': 'denied_boarding', 'Missed Connection': 'missed_connection' }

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

      <Navbar />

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
            <Zap size={13} fill="var(--blue)" /> Free to use · India, EU, UK and US rules
          </motion.div>

          {/* Headline */}
          <h1 style={{ fontSize: 'clamp(34px, 7vw, 76px)', fontFamily: 'Syne', fontWeight: 800, lineHeight: 1.08, marginBottom: 24, color: 'var(--text)' }}>
            {words.map((word, i) => (
              <motion.span key={i}
                initial={{ y: 60, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.1 + i * 0.1, duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
                style={{ display: 'inline-block', margin: '0 7px', color: word === 'disrupted?' ? 'var(--blue)' : 'var(--text)' }}
              >{word}</motion.span>
            ))}
          </h1>

          {/* Sub */}
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.5 }}
            style={{ fontSize: 19, color: 'var(--muted)', lineHeight: 1.65, marginBottom: 40, maxWidth: 520, margin: '0 auto 40px' }}
          >
            Find out what the airline owes you, see the rule behind it, and get a claim letter ready to send.
          </motion.p>

          {/* Search card */}
          <motion.div initial={{ opacity: 0, y: 36 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.88, duration: 0.55 }}
            style={{ background: 'white', border: '1.5px solid var(--border)', borderRadius: 'var(--radius-xl)', padding: '24px', boxShadow: '0 8px 40px rgba(37,99,235,0.09)' }}
          >
            <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
              <input value={flight} onChange={e => setFlight(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleCheck()}
                aria-label="Flight number" placeholder="Flight number, e.g. 6E741" className="form-input" style={{ flex: 2, minWidth: 180 }} />
              <input type="date" aria-label="Date of travel" value={date} onChange={e => setDate(e.target.value)} className="form-input" style={{ flex: 1, minWidth: 140 }} />
              <motion.button whileTap={{ scale: 0.97 }} onClick={handleCheck}
                className="btn btn-primary btn-ripple"
                style={{ padding: '0 28px', height: 46, fontSize: 15, fontWeight: 700, borderRadius: 'var(--radius-md)', gap: 8, whiteSpace: 'nowrap' }}
              >Check now <ArrowRight size={16} /></motion.button>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {CHIPS.map(chip => (
                <button key={chip} aria-pressed={claimType === chip} onClick={() => setClaimType(chip)}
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
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)', textAlign: 'left' }}><BoardingPassScan claimType={typeMap[claimType]} /></div>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} style={{ marginTop: 22 }}>
            <Link to="/demo" className="btn btn-secondary">See the demo dashboard <ArrowRight size={15} /></Link>
          </motion.div>

          {/* Demo chips */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }}
            style={{ marginTop: 16, display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}
          >
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Try a sample:</span>
            {SAMPLE_FLIGHTS.slice(0, 3).map(f => (
              <button key={f.flight} onClick={() => navigate(sampleFlightUrl(f))}
                style={{ padding: '3px 10px', borderRadius: 6, border: '1.5px solid var(--blue-border)', background: 'var(--bg-4)', color: 'var(--blue)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'JetBrains Mono' }}
              >{f.flight}</button>
            ))}
          </motion.div>
        </div>

        <motion.div animate={{ y: [0, 9, 0] }} transition={{ repeat: Infinity, duration: 1.8 }}
          style={{ position: 'absolute', bottom: 36, left: '50%', transform: 'translateX(-50%)', opacity: 0.3 }}
        ><ChevronDown size={26} color="var(--text)" /></motion.div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section id="how-it-works" style={{ padding: '100px 24px', background: 'var(--bg-2)' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <Reveal style={{ textAlign: 'center', marginBottom: 60 }}>
            <div style={{ display: 'inline-flex', padding: '5px 16px', borderRadius: 999, background: 'var(--bg-4)', border: '1px solid var(--blue-border)', color: 'var(--blue)', fontSize: 12, fontWeight: 700, marginBottom: 16 }}>HOW IT WORKS</div>
            <h2 style={{ fontFamily: 'Syne', fontSize: 'clamp(28px,4vw,44px)', fontWeight: 800, color: 'var(--text)', marginBottom: 12 }}>From flight number to claim letter</h2>
            <p style={{ fontSize: 17, color: 'var(--muted)' }}>You stay in control: nothing goes to the airline until you send it.</p>
          </Reveal>
          <Reveal style={{ marginBottom: 12 }}><StepLine /></Reveal>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <StepCard delay={0}    num={1} icon={Search}   title="Enter your flight"    desc="Flight number + date. We look up the delay or cancellation." />
            <StepCard delay={0.12} num={2} icon={Shield}   title="We check your rights" desc="We pick the rule that covers your route and show you the source." />
            <StepCard delay={0.24} num={3} icon={FileText} title="Get your letter"      desc="AI writes it from your details only, citing the rule that applies." />
            <StepCard delay={0.36} num={4} icon={Send}     title="Send & track"         desc="Email it to the airline yourself, then follow up if 14 days pass without a reply." />
          </div>
        </div>
      </section>

      {/* ── LIVE FLIGHTS ── */}
      <SampleFlightsWidget />

      {/* ── COVERAGE ── */}
      <section style={{ padding: '100px 24px', background: 'var(--bg)' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <Reveal style={{ textAlign: 'center', marginBottom: 60 }}>
            <div style={{ display: 'inline-flex', padding: '5px 16px', borderRadius: 999, background: 'var(--bg-4)', border: '1px solid var(--blue-border)', color: 'var(--blue)', fontSize: 12, fontWeight: 700, marginBottom: 16 }}>WHAT YOU CAN CLAIM</div>
            <h2 style={{ fontFamily: 'Syne', fontSize: 'clamp(28px,4vw,44px)', fontWeight: 800, color: 'var(--text)', marginBottom: 12 }}>What the rules give you on Indian flights</h2>
            <p style={{ fontSize: 17, color: 'var(--muted)' }}>Other countries' rules can pay more. Check your flight to see which one applies.</p>
          </Reveal>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
            <CoverCard delay={0}    icon="✈" title="Flight delay"     badge="Meals, refund, hotel" desc="Indian rules set no cash for delays. You get free meals after 2 to 4 hours, and a refund option on domestic flights after 6." />
            <CoverCard delay={0.08} icon="✕" title="Cancellation"     badge="Refund + up to ₹10,000" desc="Due when you hear less than 24 hours before departure and don't take another flight." />
            <CoverCard delay={0.16} icon="🚫" title="Denied boarding" badge="Up to ₹20,000"         desc="Due when the flight was overbooked and you were left behind against your will." />
            <CoverCard delay={0.24} icon="🧳" title="Lost or damaged bag"  badge="Your actual loss" desc="On international flights the airline covers proven loss up to 1,519 SDR, very roughly US$2,000." />
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <Reveal>
        <section style={{ padding: '90px 24px', background: 'linear-gradient(135deg, #1d4ed8 0%, var(--blue) 60%, #60a5fa 100%)', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: -100, right: -100, width: 400, height: 400, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', pointerEvents: 'none' }} />
          <div style={{ position: 'relative', maxWidth: 600, margin: '0 auto' }}>
            <h2 style={{ fontFamily: 'Syne', fontSize: 'clamp(28px,4vw,48px)', fontWeight: 800, color: 'white', marginBottom: 16, lineHeight: 1.15 }}>Ready to claim what you're owed?</h2>
            <p style={{ fontSize: 17, color: 'rgba(255,255,255,0.8)', marginBottom: 36 }}>Enter your flight number to see what applies. It's free.</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/flight-result"
                style={{ padding: '14px 32px', borderRadius: 'var(--radius-lg)', background: 'white', color: 'var(--blue)', fontSize: 15, fontWeight: 700, textDecoration: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.15)' }}
              >Check my flight</Link>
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
              <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.7)', lineHeight: 1.7, maxWidth: 230, marginBottom: 24 }}>
                Helps air passengers understand their rights and write to the airline.
              </p>
            </div>

            {/* Claim types */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 20 }}>Claim Types</div>
              {Object.entries(CLAIM_TYPE_LABELS).map(([type, label]) => (
                <Link key={type} to={`/flight-result?type=${type}`} style={{ display: 'block', fontSize: 14, color: 'rgba(255,255,255,0.7)', marginBottom: 11 }}>{label}</Link>
              ))}
            </div>

            {/* Legal */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 20 }}>Legal Resources</div>
              {[['DGCA AirSewa Portal', 'https://airsewa.gov.in', true], ['EU261 Regulation', 'https://europa.eu/youreurope/citizens/travel/passenger-rights/air/', true], ['Montreal Convention limits', 'https://otc-cta.gc.ca/eng/node/572828', true], ['Consumer Forum India', 'https://consumerhelpline.gov.in', true], ['Know Your Rights', '/flight-result', false]].map(([label, href, ext]) => (
                <a key={label} href={href} target={ext ? '_blank' : undefined} rel={ext ? 'noreferrer' : undefined}
                  style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 14, color: 'rgba(255,255,255,0.7)', marginBottom: 11, textDecoration: 'none', transition: 'color 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.color = 'white'}
                  onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.7)'}
                >{label}{ext && <ExternalLink size={11} />}</a>
              ))}
            </div>

            {/* About */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 20 }}>About</div>
              <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.7)', lineHeight: 1.7, marginBottom: 12 }}>
                ClaimAir is a portfolio project. It gives general information, not legal advice, and is not linked to any airline or authority.
              </p>
              <a href="https://github.com/athulr0007/ClaimAir" target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 14, color: 'rgba(255,255,255,0.7)' }}>View the code <ExternalLink size={11} /></a>
            </div>
          </div>

          {/* Laws strip */}
          <div style={{ padding: '20px 0', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.7)', marginBottom: 12, textAlign: 'center', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Applicable Regulations</div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              {['DGCA CAR Series M', 'EU Regulation 261/2004', 'Montreal Convention 1999', 'UK261', 'US DOT 14 CFR Parts 250 and 260'].map(law => (
                <span key={law} style={{ padding: '5px 14px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.1)', fontSize: 12, color: 'rgba(255,255,255,0.7)', fontWeight: 500 }}>{law}</span>
              ))}
            </div>
          </div>

          {/* Bottom */}
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', padding: '22px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)' }}>© {new Date().getFullYear()} ClaimAir</span>
            <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)' }}>General information, not legal advice</span>
          </div>
        </div>
      </footer>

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
