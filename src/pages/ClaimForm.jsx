import React, { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, ArrowLeft, ArrowRight, FileText } from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import StepWizard from '../components/StepWizard.jsx'
import BaggageForm from '../components/BaggageForm.jsx'
import YesNo from '../components/YesNo.jsx'
import { useAuthContext, useToast } from '../App.jsx'
import { createClaim, updateClaim, getClaimById, saveClaimDetails, uploadBaggagePhoto, photoLinks, deletePhotos } from '../lib/supabase.js'
import { deviceStore, isDemoId } from '../lib/demoClaims.js'
import { splitIncident } from '../lib/claimUpdates.js'
import { scanFor } from '../lib/boardingPass.js'
import DemoBanner from '../components/DemoBanner.jsx'
import { flightFromParams, toFlightData } from '../lib/claimLink.js'
import { calculateRights, getAirlineName, CLAIM_TYPE_LABELS, LAW_LABELS } from '../lib/rightsEngine.js'

const STEPS = ['Your details', 'What happened', 'Your costs', 'Review']
const EXPENSE_LABELS = { meals: 'Meals', hotel: 'Hotel', transport: 'Transport', phone: 'Phone', other: 'Other' }

const stepVariants = {
  enter:  (dir) => ({ x: dir > 0 ? 60 : -60, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit:   (dir) => ({ x: dir > 0 ? -60 : 60, opacity: 0 }),
}

// What was typed so far, so a reload or a trip to the sign-in page doesn't lose it.
// It lives in this tab only and is removed once the claim is saved.
const DRAFT = 'claimair_draft'
const readDraft = (link) => {
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT))
    return draft?.link === link ? draft : null
  } catch { return null }
}

const today = () => new Date().toLocaleDateString('en-CA') // YYYY-MM-DD in local time

function Field({ id, label, error, children }) {
  return (
    <div>
      <label className="form-label" htmlFor={id}>{label}</label>
      {children}
      {error && <div className="form-error" role="alert">{error}</div>}
    </div>
  )
}

export default function ClaimForm() {
  const { id: editId } = useParams()
  const [searchParams] = useSearchParams()
  const { user, profile, loading: authLoading } = useAuthContext()
  const toast    = useToast()
  const navigate = useNavigate()
  const demo   = isDemoId(editId)
  const userId = demo ? null : user?.id
  const store  = deviceStore(editId)
  const home   = demo ? '/demo' : '/my-claims'

  const [step,   setStep]   = useState(1)
  const [dir,    setDir]    = useState(1)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})
  const [loadState, setLoadState] = useState(editId ? 'loading' : 'ready')
  const link = searchParams.toString()
  const [draft] = useState(() => (editId ? null : readDraft(link)))
  const [scanned] = useState(() => {
    if (editId) return null
    const from = flightFromParams(searchParams)
    return scanFor(from.flight, from.date)
  })
  // Chosen here, not by the database, so trying again after a failed save never makes a second claim
  const claimId = useRef(editId || draft?.id || crypto.randomUUID())
  const loadedPhotos = useRef([])

  const [flight,  setFlight]  = useState(() => draft?.flight || flightFromParams(searchParams))
  const [type,    setType]    = useState(() => (CLAIM_TYPE_LABELS[searchParams.get('type')] ? searchParams.get('type') : 'delay'))
  const [details, setDetails] = useState(draft?.details || { fullName: scanned?.name || '', email: '', phone: '', pnr: scanned?.pnr || '' })
  const [answers, setAnswers] = useState(draft?.answers || {})
  const [expenses, setExpenses] = useState(draft?.expenses || [])
  const [baggage,  setBaggage]  = useState(draft?.baggage || {})
  const [photos,   setPhotos]   = useState([])

  const isBaggage = type === 'baggage_damage' || type === 'baggage_lost'
  const set = setter => (field, value) => setter(prev => ({ ...prev, [field]: value }))
  const setDetail = set(setDetails)
  const setAnswer = set(setAnswers)

  // Fill in what the account already knows, without replacing what was typed
  useEffect(() => {
    if (editId) return
    setDetails(d => ({ ...d, fullName: d.fullName || profile?.full_name || '', phone: d.phone || profile?.phone || '', email: d.email || user?.email || '' }))
  }, [profile, user, editId])

  useEffect(() => {
    if (editId || !flight.flight) return
    try { sessionStorage.setItem(DRAFT, JSON.stringify({ link, id: claimId.current, flight, details, answers, expenses, baggage })) } catch { /* storage is full or blocked */ }
  }, [editId, link, flight, details, answers, expenses, baggage])

  // Open a saved claim
  useEffect(() => {
    if (!editId || (authLoading && !demo)) return
    let stale = false
    const load = async () => {
      const { data: claim, error } = userId ? await getClaimById(editId) : { data: store.get(editId) }
      if (stale) return
      if (!claim) { setLoadState(error ? 'failed' : 'missing'); return }
      const { flight: savedFlight, cash: _cash, editedAt: _editedAt, ...savedAnswers } = splitIncident(claim.incident).answers
      setFlight({
        delay: claim.delay_minutes || 0, ...savedFlight,
        flight: claim.flight_number, date: claim.flight_date, origin: claim.origin_iata || '', dest: claim.destination_iata || '',
        airline: claim.airline_iata || '', airlineName: claim.airline_name || '',
      })
      setType(claim.claim_type)
      setAnswers(savedAnswers)
      setDetails({ fullName: claim.passenger_name || '', email: claim.passenger_email || '', phone: claim.passenger_phone || '', pnr: claim.pnr || '' })
      setExpenses((claim.expenses || []).map(e => ({ id: crypto.randomUUID(), category: e.category, description: e.description || '', amount: String(e.amount) })))
      const { photo_urls: paths, ...bag } = claim.baggage_claims?.[0] || {}
      setBaggage(bag)
      setLoadState('ready')
      if (paths?.length) {
        loadedPhotos.current = paths
        setPhotos(paths.map(path => ({ key: path, path, url: '' })))
        const links = await photoLinks(paths)
        if (!stale && links.length === paths.length) setPhotos(paths.map((path, i) => ({ key: path, path, url: links[i] })))
      }
    }
    load()
    return () => { stale = true }
  }, [editId, userId, authLoading])

  const rights = useMemo(
    () => calculateRights(toFlightData(flight), type, { ...answers, estimatedValue: baggage.estimated_value }),
    [flight, type, answers, baggage.estimated_value],
  )
  const dateIsFixed = !!flight.date && !!flight.scheduled?.startsWith(flight.date)
  const isEuropean = rights.law === 'EU261' || rights.law === 'UK261'
  const paidExpenses = expenses.filter(e => Number(e.amount) > 0)
  const expenseTotal = paidExpenses.reduce((s, e) => s + Number(e.amount), 0)
  // With nothing to ask for, a letter would only waste the passenger's time
  const nothingToClaim = !rights.eligible && !rights.entitlements.length && !expenseTotal

  const validateStep = () => {
    const e = {}
    if (step === 1) {
      if (!details.fullName.trim()) e.fullName = 'Enter your name as on the ticket'
      if (!/^\S+@\S+\.\S+$/.test(details.email.trim())) e.email = 'Enter a valid email address'
      if (!details.pnr.trim()) e.pnr = 'Enter your booking reference'
      if (!flight.date) e.date = 'Enter the date of your flight'
      else if (type !== 'cancellation' && flight.date > today()) e.date = 'This flight has not left yet. Come back after your travel date.'
    }
    if (step === 2 && isBaggage) {
      if (!baggage.damage_type) e.damage_type = 'Tell us what went wrong with the bag'
      else if (!(Number(baggage.estimated_value) > 0)) e.damage_type = 'Enter what your loss is worth'
    }
    if (step === 3 && expenses.some(x => !(Number(x.amount) > 0))) e.expenses = 'Enter an amount for each cost, or remove it'
    setErrors(e)
    return !Object.keys(e).length
  }

  const go = (delta) => {
    if (delta > 0 && !validateStep()) return
    if (delta < 0) setErrors({})
    setDir(delta)
    setStep(s => Math.max(1, Math.min(4, s + delta)))
  }

  const save = async (writeLetter) => {
    setSaving(true)
    const claim = {
      flight_number: flight.flight, flight_date: flight.date,
      origin_iata: flight.origin, destination_iata: flight.dest,
      airline_iata: flight.airline, airline_name: flight.airlineName || getAirlineName(flight.airline),
      claim_type: type, delay_minutes: flight.delay,
      applicable_law: rights.law, compensation_amount: rights.eligible ? rights.amount : 0, currency: rights.currency,
      pnr: details.pnr.trim(), passenger_name: details.fullName.trim(),
      passenger_email: details.email.trim(), passenger_phone: details.phone.trim(),
      out_of_pocket_total: expenseTotal,
      incident: {
        ...answers,
        cash: rights.eligible ? rights.cash : 'none',
        editedAt: new Date().toISOString(), // letters written before this are out of date
        flight: { arrivalDelay: flight.arrivalDelay, scheduled: flight.scheduled, originCountry: flight.originCountry, destCountry: flight.destCountry, km: flight.km },
      },
    }
    // Files and progress may have been added since this form was opened, so they come from the saved claim
    const edit = saved => ({ ...claim, incident: { ...splitIncident(saved.incident).progress, ...claim.incident } })
    const expenseRows = paidExpenses.map(e => ({ category: e.category, description: e.description.trim(), amount: Number(e.amount), currency: 'INR' }))
    const bagRow = isBaggage ? {
      bag_description: baggage.bag_description || null, bag_color: baggage.bag_color || null, bag_brand: baggage.bag_brand || null,
      damage_type: baggage.damage_type || null, pir_filed: baggage.pir_filed === true, pir_reference: baggage.pir_reference || null,
      estimated_value: Number(baggage.estimated_value) || null, items_damaged: baggage.items_damaged || null,
    } : null

    try {
      let photosFailed = 0
      if (userId) {
        const result = editId
          ? await updateClaim(editId, edit)
          : await createClaim({ ...claim, id: claimId.current, user_id: userId, status: 'draft' })
        if (result.error) throw result.error

        const paths = []
        const uploaded = []
        for (const photo of isBaggage ? photos : []) {
          const { path } = photo.path ? photo : await uploadBaggagePhoto(userId, claimId.current, photo.file)
          if (path) paths.push(path)
          else photosFailed++
          uploaded.push(path ? { ...photo, path } : photo)
        }
        setPhotos(uploaded)
        const { error } = await saveClaimDetails(claimId.current, { expenses: expenseRows, baggage: bagRow && { ...bagRow, photo_urls: paths } })
        if (error) throw error
        const removed = loadedPhotos.current.filter(path => !paths.includes(path))
        if (removed.length) await deletePhotos(removed)
      } else {
        const details = { expenses: expenseRows, baggage_claims: bagRow ? [bagRow] : [] }
        if (store.get(claimId.current)) store.update(claimId.current, saved => ({ ...edit(saved), ...details }))
        else store.add({ ...claim, ...details, id: claimId.current, status: 'draft' })
      }
      if (!editId) sessionStorage.removeItem(DRAFT)
      if (photosFailed) toast(`${photosFailed} photo${photosFailed > 1 ? 's' : ''} could not be uploaded. The rest of your claim is saved.`, 'error')
      else toast('Claim saved', 'success')
      // Replace this page, so Back doesn't reopen an empty form and save the claim twice
      if (writeLetter) navigate(`/letter/${claimId.current}`, { replace: true, state: { fresh: true } })
      else navigate(home, { replace: true })
    } catch (e) {
      console.error('Saving the claim failed', e)
      toast('Your claim could not be saved. Your answers are still here, so please try again.', 'error')
      setSaving(false)
    }
  }

  const text = (id, label, value, onChange, props = {}, error) => (
    <Field id={id} label={label} error={error}>
      <input id={id} className="form-input" value={value ?? ''} onChange={e => onChange(e.target.value)} {...props} />
    </Field>
  )

  const renderDetails = () => (
    <div className="form-grid">
      {text('cf-name', 'Full name *', details.fullName, v => setDetail('fullName', v), { placeholder: 'As on your ticket', autoComplete: 'name', maxLength: 80 }, errors.fullName)}
      {scanned && <p className="note note-blue" style={{ fontSize: 13 }}>We filled in your name and booking reference from the boarding pass. Check the name: passes can shorten it or add a title such as Mr.</p>}
      {text('cf-email', 'Email address *', details.email, v => setDetail('email', v), { type: 'email', placeholder: 'you@email.com', autoComplete: 'email' }, errors.email)}
      {text('cf-phone', 'Phone number', details.phone, v => setDetail('phone', v), { type: 'tel', placeholder: '+91 98765 43210', autoComplete: 'tel' })}
      {text('cf-pnr', 'PNR / booking reference *', details.pnr, v => setDetail('pnr', v.toUpperCase()), { placeholder: 'e.g. XKPL92', maxLength: 12, autoComplete: 'off', style: { fontFamily: 'JetBrains Mono' } }, errors.pnr)}
      {/* The delay we looked up belongs to one day, so that day can't be changed here */}
      {text('cf-date', 'Date of travel *', flight.date, v => setFlight(f => ({ ...f, date: v })), { type: 'date', readOnly: dateIsFixed, ...(type === 'cancellation' ? {} : { max: today() }) }, errors.date)}
      {dateIsFixed && <p style={{ fontSize: 13, color: 'var(--muted)' }}>Flew on another day? <Link to={`/flight-result?flight=${flight.flight}&type=${type}`} style={{ color: 'var(--blue)', fontWeight: 600 }}>Search again with that date</Link></p>}
    </div>
  )

  const reasonField = (label, options) => (
    <Field id="cf-reason" label={label}>
      <select id="cf-reason" className="form-select" value={answers.reason || ''} onChange={e => setAnswer('reason', e.target.value)}>
        <option value="">Choose one</option>
        {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
      </select>
    </Field>
  )
  const fareField = rights.law === 'DGCA' && text('cf-fare', 'One-way basic fare plus fuel charge (₹)', answers.fare, v => setAnswer('fare', v), { type: 'number', min: 0, inputMode: 'decimal', placeholder: 'From your ticket or invoice' })
  const arrivalField = text('cf-late', 'How many hours late did you reach your final destination?', answers.arrivalLateHours, v => setAnswer('arrivalLateHours', v), { type: 'number', min: 0, step: 0.5, inputMode: 'decimal', placeholder: 'e.g. 4' })

  const renderIncident = () => (
    <>
      {isBaggage && (
        <BaggageForm data={baggage} onChange={setBaggage} photos={photos} onPhotosChange={setPhotos} canUpload={!!userId} international={rights.law === 'Montreal'} />
      )}
      {errors.damage_type && <div className="form-error" role="alert">{errors.damage_type}</div>}

      {type === 'cancellation' && (
        <Field id="cf-notice" label="When did the airline tell you?">
          <select id="cf-notice" className="form-select" value={answers.notice || ''} onChange={e => setAnswer('notice', e.target.value)}>
            <option value="">Choose one</option>
            <option value="under24h">Less than 24 hours before departure</option>
            <option value="under14d">24 hours to 14 days before departure</option>
            <option value="over14d">More than 14 days before departure</option>
          </select>
        </Field>
      )}
      {(type === 'missed_connection' || (type === 'delay' && isEuropean)) && arrivalField}

      {type === 'denied_boarding' && reasonField('Why were you refused boarding?', [
        ['overbooking', 'The flight was overbooked'], ['document', 'A document problem'], ['security', 'A security reason'], ['other', 'Something else'],
      ])}
      {!isBaggage && type !== 'denied_boarding' && reasonField('What reason did the airline give?', [
        ['weather', 'Bad weather'], ['technical', 'Technical fault'], ['atc', 'Air traffic control'], ['security_risk', 'Security risk'], ['staff', 'Staff shortage'], ['none', 'No reason given'], ['other', 'Something else'],
      ])}

      {['cancellation', 'missed_connection', 'denied_boarding'].includes(type) && (
        <div className="form-grid">
          <YesNo label="Did you take another flight from the airline?" value={answers.altFlight ?? null} onChange={v => setAnswer('altFlight', v)} />
          {answers.altFlight === true && text('cf-alt', 'Hours after your original flight', answers.altHours, v => setAnswer('altHours', v), { type: 'number', min: 0, step: 0.5, inputMode: 'decimal', placeholder: 'e.g. 4' })}
          {fareField}
        </div>
      )}
      {!isBaggage && (
        <YesNo label="Did the airline give you meals, or a hotel if you waited overnight?" value={answers.offeredMeals ?? null} onChange={v => setAnswer('offeredMeals', v)} />
      )}
      <RightsNote rights={rights} />
    </>
  )

  const updateExpense = (id, field, value) => setExpenses(list => list.map(e => (e.id === id ? { ...e, [field]: value } : e)))

  const renderCosts = () => (
    <>
      <p style={{ fontSize: 14, color: 'var(--muted)' }}>Add anything you paid for because of the disruption, such as food, a hotel or a taxi. Skip this if you had no costs.</p>
      {expenses.map((exp, i) => (
        <fieldset key={exp.id} className="expense-row">
          <legend className="sr-only">Cost {i + 1}</legend>
          <select aria-label="Type of cost" className="form-select" value={exp.category} onChange={e => updateExpense(exp.id, 'category', e.target.value)}>
            {Object.entries(EXPENSE_LABELS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
          </select>
          <input aria-label="Amount in rupees" className="form-input" type="number" min="0" inputMode="decimal" placeholder="Amount (₹)" value={exp.amount} onChange={e => updateExpense(exp.id, 'amount', e.target.value)} />
          <input aria-label="Description" className="form-input expense-description" maxLength={100} placeholder="e.g. dinner at the airport" value={exp.description} onChange={e => updateExpense(exp.id, 'description', e.target.value)} />
          <button type="button" aria-label={`Remove cost ${i + 1}`} onClick={() => setExpenses(list => list.filter(e => e.id !== exp.id))} className="btn btn-danger" style={{ width: 46, height: 46, padding: 0 }}>
            <Trash2 size={15} />
          </button>
        </fieldset>
      ))}
      {errors.expenses && <div className="form-error" role="alert">{errors.expenses}</div>}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <button type="button" onClick={() => setExpenses(list => [...list, { id: crypto.randomUUID(), category: 'meals', description: '', amount: '' }])} className="btn btn-secondary btn-sm">
          <Plus size={14} /> Add a cost
        </button>
        {expenseTotal > 0 && <strong>Total ₹{expenseTotal.toLocaleString('en-IN')}</strong>}
      </div>
      {expenses.length > 0 && <p className="note">Keep your receipts. You can add them to your claim pack on the next page.</p>}
    </>
  )

  const renderReview = () => (
    <>
      <dl style={{ borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)', overflow: 'hidden' }}>
        {[
          ['Passenger', details.fullName], ['Email', details.email], ['Phone', details.phone], ['PNR', details.pnr],
          ['Flight', `${flight.flight}, ${flight.origin} to ${flight.dest}`], ['Date', flight.date],
          ['Claim', CLAIM_TYPE_LABELS[type]], ['Rule', LAW_LABELS[rights.law]],
          ['You can ask for', rights.eligible ? rights.amountDisplay : 'No cash payment'],
          expenseTotal > 0 && ['Your costs', `₹${expenseTotal.toLocaleString('en-IN')}`],
          photos.length > 0 && ['Photos', String(photos.length)],
        ].filter(row => row && row[1]).map(([label, value]) => (
          <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '11px 16px', borderBottom: '1px solid var(--border)', fontSize: 14 }}>
            <dt style={{ color: 'var(--muted)', flexShrink: 0 }}>{label}</dt>
            <dd style={{ fontWeight: 600, textAlign: 'right', overflowWrap: 'anywhere' }}>{value}</dd>
          </div>
        ))}
      </dl>
      <RightsNote rights={rights} />
      {nothingToClaim && <p className="note note-amber">From your answers, there is nothing to ask the airline for. If something is wrong, go back and change it.</p>}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <button type="button" onClick={() => save(false)} disabled={saving} className="btn btn-secondary" style={{ flex: '1 1 140px', height: 46 }}>Save for later</button>
        <button type="button" onClick={() => save(true)} disabled={saving || nothingToClaim} className="btn btn-primary" style={{ flex: '2 1 200px', height: 46 }}>
          {saving ? <><div className="spinner" /> Saving...</> : <><FileText size={16} /> Write my letter</>}
        </button>
      </div>
      <p style={{ fontSize: 12, color: 'var(--muted)', textAlign: 'center' }}>Nothing is sent to the airline. You check the letter and send it yourself.</p>
    </>
  )

  const problem = {
    loading: <div className="skeleton" style={{ height: 320, borderRadius: 'var(--radius-xl)' }} />,
    missing: <Notice title="Claim not found" text="It may have been deleted, or saved in another account or browser." to="/my-claims" action="My claims" />,
    failed: <Notice title="This claim could not be loaded" text="Check your connection and reload the page." to="/my-claims" action="My claims" />,
    ready: !flight.flight && <Notice title="Find your flight first" text="We need the flight to work out your rights." to="/flight-result" action="Check a flight" />,
  }[loadState]

  return (
    <div className="page-wrapper" style={{ paddingTop: 60, background: 'var(--bg-2)' }}>
      <Navbar />
      <main style={{ maxWidth: 640, margin: '0 auto', padding: '40px 16px 80px' }}>
        {problem || (
          <>
            {demo && <DemoBanner />}
            <button type="button" onClick={() => navigate(-1)} className="back-link"><ArrowLeft size={14} /> Back</button>
            <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 4 }}>{editId ? 'Edit your claim' : 'Make a claim'}</h1>
            <p style={{ fontSize: 14, color: 'var(--muted)' }}>{flight.flight}, {flight.origin} to {flight.dest} · {CLAIM_TYPE_LABELS[type]}</p>

            <div className="form-card">
              <StepWizard steps={STEPS} currentStep={step} />
              <div style={{ overflowX: 'clip' }}>
                <AnimatePresence mode="wait" custom={dir} initial={false}>
                  <motion.div key={step} custom={dir} variants={stepVariants} initial="enter" animate="center" exit="exit" transition={{ duration: 0.2 }}
                    style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
                  >
                    <h2 style={{ fontSize: 18 }}>{STEPS[step - 1]}</h2>
                    {step === 1 && renderDetails()}
                    {step === 2 && renderIncident()}
                    {step === 3 && renderCosts()}
                    {step === 4 && renderReview()}
                  </motion.div>
                </AnimatePresence>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 28, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
                <button type="button" onClick={() => go(-1)} disabled={step === 1 || saving} className="btn btn-ghost"><ArrowLeft size={15} /> Back</button>
                {step < 4 && <button type="button" onClick={() => go(1)} className="btn btn-primary">Next <ArrowRight size={15} /></button>}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}

function RightsNote({ rights }) {
  return (
    <div className={`note ${rights.eligible ? 'note-blue' : 'note-amber'}`} aria-live="polite">
      <strong>{rights.eligible ? rights.amountDisplay : 'No cash payment'}</strong>
      <div>{rights.explanation}</div>
      {rights.entitlements.length > 0 && <ul style={{ paddingLeft: 18, marginTop: 6 }}>{rights.entitlements.map(e => <li key={e}>{e}</li>)}</ul>}
    </div>
  )
}

function Notice({ title, text, to, action }) {
  return (
    <div className="form-card" style={{ textAlign: 'center' }}>
      <h1 style={{ fontSize: 22, marginBottom: 8 }}>{title}</h1>
      <p style={{ color: 'var(--muted)', marginBottom: 20 }}>{text}</p>
      <Link to={to} className="btn btn-primary">{action}</Link>
    </div>
  )
}
