import React, { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, ArrowLeft, ArrowRight, Check } from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import StepWizard from '../components/StepWizard.jsx'
import BaggageForm from '../components/BaggageForm.jsx'
import { useAuthContext } from '../App.jsx'
import { useToast } from '../App.jsx'
import { useClaims } from '../hooks/useClaims.js'
import { formatCurrency } from '../lib/rightsEngine.js'

const STEPS = ['Your details', 'Incident', 'Evidence', 'Review']

const CLAIM_TYPE_LABELS = {
  delay: 'Flight Delay', cancellation: 'Cancellation',
  baggage_damage: 'Baggage Damage', baggage_lost: 'Baggage Lost',
  denied_boarding: 'Denied Boarding', missed_connection: 'Missed Connection',
}

const stepVariants = {
  enter:  (dir) => ({ x: dir > 0 ? 80 : -80, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit:   (dir) => ({ x: dir > 0 ? -80 : 80, opacity: 0 }),
}

/* ── Yes/No Toggle ── */
function YesNo({ value, onChange }) {
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      {['Yes', 'No'].map(v => (
        <button key={v} type="button" onClick={() => onChange(v === 'Yes')}
          style={{
            flex: 1, height: 42, borderRadius: 8, border: '1px solid var(--border-2)',
            background: (value === true && v === 'Yes') || (value === false && v === 'No') ? 'var(--blue)' : 'var(--bg-2)',
            color: 'white', fontSize: 14, fontWeight: 500, cursor: 'pointer', transition: 'all 0.2s',
          }}
        >{v}</button>
      ))}
    </div>
  )
}

export default function ClaimForm() {
  const { user, profile } = useAuthContext()
  const toast    = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { createClaim } = useClaims(user)

  const prefill = {
    flight:   searchParams.get('flight')   || '',
    date:     searchParams.get('date')     || '',
    type:     searchParams.get('type')     || 'delay',
    airline:  searchParams.get('airline')  || '',
    origin:   searchParams.get('origin')   || '',
    dest:     searchParams.get('dest')     || '',
    delay:    searchParams.get('delay')    || '0',
    amount:   searchParams.get('amount')   || '0',
    currency: searchParams.get('currency') || 'INR',
    law:      searchParams.get('law')      || 'DGCA',
  }

  const [step,    setStep]    = useState(1)
  const [dir,     setDir]     = useState(1)
  const [saving,  setSaving]  = useState(false)

  const [details, setDetails] = useState({
    fullName:   profile?.full_name || '',
    email:      user?.email || '',
    phone:      profile?.phone || '',
    pnr:        '',
    passport:   '',
  })

  const [incident, setIncident] = useState({
    flightDate:    prefill.date,
    scheduledTime: '',
    actualTime:    '',
    cancelled:     prefill.type === 'cancellation',
    reason:        '',
    offeredVoucher: null,
    offeredMeals:   null,
    // denied boarding
    altFlightOffered: null,
    altFlightHours:   '',
    compAtAirport:    null,
    compAtAirportAmt: '',
    deniedReason:     '',
  })

  const [expenses, setExpenses] = useState([])
  const [baggage,  setBaggage]  = useState({ photo_urls: [] })
  const [errors,   setErrors]   = useState({})

  const isBaggage  = ['baggage_damage', 'baggage_lost'].includes(prefill.type)
  const isDenied   = prefill.type === 'denied_boarding'
  const isDelay    = ['delay', 'cancellation', 'missed_connection'].includes(prefill.type)

  // Prefill profile
  useEffect(() => {
    if (profile) setDetails(d => ({ ...d, fullName: profile.full_name || d.fullName, phone: profile.phone || d.phone }))
    if (user)    setDetails(d => ({ ...d, email: user.email || d.email }))
  }, [profile, user])

  const validateStep = () => {
    const e = {}
    if (step === 1) {
      if (!details.fullName.trim()) e.fullName = 'Required'
      if (!details.email.includes('@')) e.email = 'Valid email required'
      if (!details.pnr.trim()) e.pnr = 'PNR is required'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const go = (delta) => {
    if (delta > 0 && !validateStep()) return
    setDir(delta)
    setStep(s => Math.max(1, Math.min(4, s + delta)))
  }

  const addExpense = () => setExpenses(e => [...e, { id: Date.now(), category: 'meals', description: '', amount: '', receipt_url: '' }])
  const removeExpense = (id) => setExpenses(e => e.filter(x => x.id !== id))
  const updateExpense = (id, field, val) => setExpenses(e => e.map(x => x.id === id ? { ...x, [field]: val } : x))

  const expenseTotal = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0)

  const handleSubmit = async (isDraft = false) => {
    if (!isDraft && !validateStep()) return
    setSaving(true)

    const claimData = {
      flight_number:        prefill.flight,
      flight_date:          incident.flightDate || prefill.date || new Date().toISOString().slice(0, 10),
      origin_iata:          prefill.origin,
      destination_iata:     prefill.dest,
      airline_iata:         prefill.airline,
      claim_type:           prefill.type,
      delay_minutes:        Number(prefill.delay) || 0,
      applicable_law:       prefill.law,
      compensation_amount:  Number(prefill.amount) || 0,
      currency:             prefill.currency,
      pnr:                  details.pnr,
      passenger_name:       details.fullName,
      passenger_email:      details.email,
      passenger_phone:      details.phone,
      status:               isDraft ? 'draft' : 'submitted',
      out_of_pocket_total:  expenseTotal,
      submitted_at:         isDraft ? null : new Date().toISOString(),
      notes:                '',
    }

    const { data, error } = await createClaim(claimData)

    if (error) {
      toast('Failed to save claim: ' + (error.message || error), 'error')
      setSaving(false)
      return
    }

    toast(isDraft ? 'Claim saved as draft' : 'Claim submitted!', 'success')
    navigate(`/letter/${data.id}?flight=${prefill.flight}&type=${prefill.type}&airline=${prefill.airline}&origin=${prefill.origin}&dest=${prefill.dest}&amount=${prefill.amount}&currency=${prefill.currency}&law=${prefill.law}&name=${encodeURIComponent(details.fullName)}&pnr=${details.pnr}&delay=${prefill.delay}`)
  }

  const renderStep = () => {
    switch (step) {
      case 1: return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <h3 style={{ fontFamily: 'Syne', fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Your details</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Full name *</label>
              <input className="form-input" placeholder="As on ticket" value={details.fullName} onChange={e => setDetails(d => ({ ...d, fullName: e.target.value }))} />
              {errors.fullName && <div className="form-error">{errors.fullName}</div>}
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Email address *</label>
              <input className="form-input" type="email" placeholder="you@email.com" value={details.email} onChange={e => setDetails(d => ({ ...d, email: e.target.value }))} />
              {errors.email && <div className="form-error">{errors.email}</div>}
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Phone number</label>
              <input className="form-input" placeholder="+91 98765 43210" value={details.phone} onChange={e => setDetails(d => ({ ...d, phone: e.target.value }))} />
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">PNR / Booking ref *</label>
              <input className="form-input" placeholder="e.g. XKPL92" value={details.pnr} onChange={e => setDetails(d => ({ ...d, pnr: e.target.value.toUpperCase() }))} style={{ fontFamily: 'JetBrains Mono', letterSpacing: '0.08em' }} />
              {errors.pnr && <div className="form-error">{errors.pnr}</div>}
            </div>
          </div>
          {(prefill.origin && prefill.dest && !['BOM','DEL','BLR','HYD','MAA'].includes(prefill.dest)) && (
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Passport number <span style={{ color: 'var(--muted-2)' }}>(optional — for international claims)</span></label>
              <input className="form-input" placeholder="A1234567" value={details.passport} onChange={e => setDetails(d => ({ ...d, passport: e.target.value }))} />
            </div>
          )}
        </div>
      )

      case 2: return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <h3 style={{ fontFamily: 'Syne', fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Incident details</h3>
          <div style={{ padding: '12px 16px', background: 'var(--blue-subtle)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(37,99,235,0.2)', fontSize: 13, color: 'var(--blue-light)' }}>
            ✈ {prefill.flight} · {CLAIM_TYPE_LABELS[prefill.type] || prefill.type} · {prefill.origin} → {prefill.dest}
          </div>

          {isBaggage && (
            <BaggageForm data={baggage} onChange={setBaggage} onPhotoUpload={null} />
          )}

          {isDenied && (
            <>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Were you offered an alternative flight?</label>
                <YesNo value={incident.altFlightOffered} onChange={v => setIncident(i => ({ ...i, altFlightOffered: v }))} />
              </div>
              <AnimatePresence>
                {incident.altFlightOffered && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">How many hours later did you travel?</label>
                    <input className="form-input" type="number" placeholder="e.g. 4" value={incident.altFlightHours} onChange={e => setIncident(i => ({ ...i, altFlightHours: e.target.value }))} />
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Were you offered compensation at the airport?</label>
                <YesNo value={incident.compAtAirport} onChange={v => setIncident(i => ({ ...i, compAtAirport: v }))} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Reason for denial</label>
                <select className="form-select" value={incident.deniedReason} onChange={e => setIncident(i => ({ ...i, deniedReason: e.target.value }))}>
                  <option value="">Select reason</option>
                  <option value="overbooking">Overbooking</option>
                  <option value="document">Missing document</option>
                  <option value="security">Security reason</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </>
          )}

          {isDelay && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Date of travel</label>
                  <input className="form-input" type="date" value={incident.flightDate} onChange={e => setIncident(i => ({ ...i, flightDate: e.target.value }))} />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Scheduled departure</label>
                  <input className="form-input" type="time" value={incident.scheduledTime} onChange={e => setIncident(i => ({ ...i, scheduledTime: e.target.value }))} />
                </div>
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">
                  <span style={{ marginRight: 16 }}>Actual departure</span>
                  <label style={{ fontSize: 13, color: 'var(--muted)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <input type="checkbox" checked={incident.cancelled} onChange={e => setIncident(i => ({ ...i, cancelled: e.target.checked }))} style={{ accentColor: 'var(--blue)' }} />
                    Flight was cancelled
                  </label>
                </label>
                {!incident.cancelled && (
                  <input className="form-input" type="time" value={incident.actualTime} onChange={e => setIncident(i => ({ ...i, actualTime: e.target.value }))} />
                )}
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Reason given by airline</label>
                <select className="form-select" value={incident.reason} onChange={e => setIncident(i => ({ ...i, reason: e.target.value }))}>
                  <option value="">Select reason</option>
                  <option value="weather">Weather conditions</option>
                  <option value="technical">Technical / Mechanical fault</option>
                  <option value="atc">ATC restriction</option>
                  <option value="staff">Staff shortage</option>
                  <option value="overbooking">Overbooking</option>
                  <option value="none">No reason given</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Were you offered a voucher?</label>
                  <YesNo value={incident.offeredVoucher} onChange={v => setIncident(i => ({ ...i, offeredVoucher: v }))} />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Were you offered meals / hotel?</label>
                  <YesNo value={incident.offeredMeals} onChange={v => setIncident(i => ({ ...i, offeredMeals: v }))} />
                </div>
              </div>

              {/* Expenses */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <label className="form-label" style={{ marginBottom: 0 }}>Out-of-pocket expenses</label>
                  <button type="button" onClick={addExpense} className="btn btn-secondary btn-sm" style={{ gap: 6 }}>
                    <Plus size={13} /> Add expense
                  </button>
                </div>
                {expenses.length === 0 && (
                  <div style={{ padding: '16px', background: 'var(--bg)', borderRadius: 8, fontSize: 13, color: 'var(--muted)', textAlign: 'center', border: '1px dashed var(--border)' }}>
                    No expenses added — click "Add expense" to add meals, hotel, or taxi costs
                  </div>
                )}
                {expenses.map((exp, i) => (
                  <div key={exp.id} style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'flex-start' }}>
                    <select className="form-select" style={{ width: 130, flexShrink: 0 }} value={exp.category} onChange={e => updateExpense(exp.id, 'category', e.target.value)}>
                      <option value="meals">Meals</option>
                      <option value="hotel">Hotel</option>
                      <option value="transport">Transport</option>
                      <option value="phone">Phone</option>
                      <option value="other">Other</option>
                    </select>
                    <input className="form-input" placeholder="Description" value={exp.description} onChange={e => updateExpense(exp.id, 'description', e.target.value)} style={{ flex: 2 }} />
                    <div style={{ position: 'relative', width: 110, flexShrink: 0 }}>
                      <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)', fontSize: 13 }}>₹</span>
                      <input className="form-input" style={{ paddingLeft: 24 }} type="number" placeholder="0" value={exp.amount} onChange={e => updateExpense(exp.id, 'amount', e.target.value)} />
                    </div>
                    <button type="button" onClick={() => removeExpense(exp.id)} style={{ width: 44, height: 44, borderRadius: 8, background: 'var(--red-bg)', border: '1px solid rgba(239,68,68,0.2)', color: 'var(--red)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                {expenseTotal > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '8px 12px', background: 'var(--bg)', borderRadius: 8, fontSize: 14, fontWeight: 600 }}>
                    Total: <span style={{ fontFamily: 'JetBrains Mono', color: 'var(--amber)', marginLeft: 8 }}>₹{expenseTotal.toLocaleString()}</span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )

      case 3: return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <h3 style={{ fontFamily: 'Syne', fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Evidence review</h3>
          {isBaggage && baggage.photo_urls?.length > 0 && (
            <div>
              <label className="form-label">Uploaded photos</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: 8 }}>
                {baggage.photo_urls.map((url, i) => (
                  <img key={i} src={url} alt="" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }} />
                ))}
              </div>
            </div>
          )}
          {expenses.length > 0 && (
            <div>
              <label className="form-label">Expenses summary</label>
              <div style={{ background: 'var(--bg)', borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border)' }}>
                {expenses.map((exp, i) => (
                  <div key={exp.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', borderBottom: i < expenses.length - 1 ? '1px solid var(--border)' : 'none', fontSize: 13 }}>
                    <span style={{ color: 'var(--muted)', textTransform: 'capitalize' }}>{exp.category} — {exp.description}</span>
                    <span style={{ fontFamily: 'JetBrains Mono', color: 'var(--text)' }}>₹{Number(exp.amount).toLocaleString()}</span>
                  </div>
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', fontWeight: 700, borderTop: '1px solid var(--border-2)' }}>
                  <span>Total</span>
                  <span style={{ fontFamily: 'JetBrains Mono', color: 'var(--amber)' }}>₹{expenseTotal.toLocaleString()}</span>
                </div>
              </div>
            </div>
          )}
          {expenses.length === 0 && (!isBaggage || baggage.photo_urls?.length === 0) && (
            <div style={{ padding: '40px 20px', textAlign: 'center', background: 'var(--bg)', borderRadius: 12, border: '1px dashed var(--border)' }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>📋</div>
              <div style={{ color: 'var(--muted)', fontSize: 14 }}>No evidence added. You can still proceed.</div>
            </div>
          )}
          <div style={{ padding: '14px 16px', background: 'var(--green-bg)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 'var(--radius-md)', fontSize: 13, color: 'var(--green)' }}>
            ✓ Everything looks right? Click "Next" to review your full claim.
          </div>
        </div>
      )

      case 4: return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <h3 style={{ fontFamily: 'Syne', fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Review & submit</h3>
          <div style={{ background: 'var(--bg)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)', overflow: 'hidden' }}>
            {[
              { label: 'Passenger',    value: details.fullName },
              { label: 'Email',        value: details.email },
              { label: 'Phone',        value: details.phone || '—' },
              { label: 'PNR',          value: details.pnr, mono: true },
              { label: 'Flight',       value: prefill.flight, mono: true },
              { label: 'Date',         value: incident.flightDate || prefill.date || '—' },
              { label: 'Route',        value: `${prefill.origin} → ${prefill.dest}` },
              { label: 'Claim type',   value: CLAIM_TYPE_LABELS[prefill.type] },
              { label: 'Applicable law', value: prefill.law },
              { label: 'Compensation', value: formatCurrency(Number(prefill.amount), prefill.currency), highlight: true },
              expenseTotal > 0 && { label: 'Expenses total', value: `₹${expenseTotal.toLocaleString()}` },
            ].filter(Boolean).map(({ label, value, mono, highlight }) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '11px 16px', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                <span style={{ color: 'var(--muted)' }}>{label}</span>
                <span style={{ fontFamily: mono ? 'JetBrains Mono' : 'inherit', color: highlight ? 'var(--green)' : 'var(--text)', fontWeight: highlight ? 700 : 500 }}>{value}</span>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <motion.button whileTap={{ scale: 0.97 }} onClick={() => handleSubmit(true)} disabled={saving} className="btn btn-secondary" style={{ flex: 1 }}>
              Save as draft
            </motion.button>
            <motion.button whileTap={{ scale: 0.97 }} onClick={() => handleSubmit(false)} disabled={saving} className="btn btn-primary btn-ripple" style={{ flex: 2, gap: 8 }}>
              {saving ? <><div className="spinner" /> Submitting...</> : <><Check size={16} /> Submit claim</>}
            </motion.button>
          </div>
          <p style={{ fontSize: 12, color: 'var(--muted-2)', textAlign: 'center' }}>
            By submitting, you confirm the details above are accurate to the best of your knowledge.
          </p>
        </div>
      )
    }
  }

  return (
    <div className="page-wrapper" style={{ paddingTop: 60, background: 'var(--bg-2)' }}>
      <Navbar />
      <div style={{ maxWidth: 620, margin: '0 auto', padding: '40px 24px 80px' }}>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div style={{ marginBottom: 8 }}>
            <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, padding: 0, marginBottom: 20 }}>
              <ArrowLeft size={14} /> Back
            </button>
            <h1 style={{ fontFamily: 'Syne', fontSize: 24, fontWeight: 800, marginBottom: 4 }}>File a claim</h1>
            <p style={{ fontSize: 14, color: 'var(--muted)' }}>
              {prefill.flight ? `Flight ${prefill.flight} · ${CLAIM_TYPE_LABELS[prefill.type]}` : 'Complete the steps below'}
            </p>
          </div>

          <div style={{ background: 'white', border: '1.5px solid var(--border)', borderRadius: 'var(--radius-xl)', padding: '28px 28px', marginTop: 24, boxShadow: 'var(--shadow-sm)' }}>
            <StepWizard steps={STEPS} currentStep={step} />

            <div style={{ overflow: 'hidden', position: 'relative' }}>
              <AnimatePresence mode="wait" custom={dir}>
                <motion.div
                  key={step}
                  custom={dir}
                  variants={stepVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.25, ease: 'easeInOut' }}
                >
                  {renderStep()}
                </motion.div>
              </AnimatePresence>
            </div>

            {step < 4 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 28, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
                <motion.button whileTap={{ scale: 0.97 }} onClick={() => go(-1)} disabled={step === 1} className="btn btn-ghost" style={{ gap: 6 }}>
                  <ArrowLeft size={15} /> Back
                </motion.button>
                <motion.button whileTap={{ scale: 0.97 }} onClick={() => go(1)} className="btn btn-primary btn-ripple" style={{ gap: 6 }}>
                  Next <ArrowRight size={15} />
                </motion.button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  )
}
