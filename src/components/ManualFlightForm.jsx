import React, { useState } from 'react'
import { ArrowRight, PlaneTakeoff } from 'lucide-react'
import { getAirlineName } from '../lib/rightsEngine.js'

const TIMED_CLAIMS = ['delay', 'cancellation']

/* Shown when a flight can't be looked up, so the visitor can still check their rights */
export default function ManualFlightForm({ flightNumber, claimType, title, message, origin = '', dest = '', onSubmit }) {
  const [form, setForm] = useState({ origin, dest, hours: '', minutes: '', cancelled: claimType === 'cancellation' })
  const [errors, setErrors] = useState({})
  const asksTiming = TIMED_CLAIMS.includes(claimType)

  const set = (field, value) => setForm(f => ({ ...f, [field]: value }))
  const setAirport = field => e => set(field, e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3))
  const setNumber = (field, max) => e => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 2)
    set(field, digits && String(Math.min(Number(digits), max)))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const delay = form.cancelled || !asksTiming ? 0 : Number(form.hours) * 60 + Number(form.minutes)
    const found = {}
    if (form.origin.length !== 3) found.origin = 'Enter the 3-letter airport code'
    if (form.dest.length !== 3) found.dest = 'Enter the 3-letter airport code'
    else if (form.dest === form.origin) found.dest = 'Must be different from departure'
    if (asksTiming && !form.cancelled && !delay) found.delay = 'Enter how late the flight was, or tick cancelled'
    setErrors(found)
    if (Object.keys(found).length) return

    const airlineCode = flightNumber.slice(0, 2)
    onSubmit({
      flight:        { iata: flightNumber, number: flightNumber.slice(2) },
      airline:       { name: getAirlineName(airlineCode), iata: airlineCode },
      departure:     { iata: form.origin, delay },
      arrival:       { iata: form.dest },
      flight_status: asksTiming && form.cancelled ? 'cancelled' : 'landed',
      delay_minutes: delay,
    })
  }

  const field = (id, label, input, error) => (
    <div className="form-group" style={{ margin: 0 }}>
      <label className="form-label" htmlFor={id}>{label}</label>
      {input}
      {error && <div className="form-error" role="alert">{error}</div>}
    </div>
  )

  return (
    <form onSubmit={handleSubmit} noValidate
      style={{ background: 'white', border: '1.5px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: 24, boxShadow: 'var(--shadow-sm)' }}
    >
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 20 }}>
        <PlaneTakeoff size={22} color="var(--blue)" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <h2 style={{ fontFamily: 'Syne', fontSize: 18, fontWeight: 700, marginBottom: 6 }}>{title}</h2>
          <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6 }}>{message}</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 16 }}>
        {field('mf-origin', 'From (airport code)',
          <input id="mf-origin" className="form-input" placeholder="e.g. COK" autoComplete="off" value={form.origin} onChange={setAirport('origin')} />, errors.origin)}
        {field('mf-dest', 'To (airport code)',
          <input id="mf-dest" className="form-input" placeholder="e.g. DEL" autoComplete="off" value={form.dest} onChange={setAirport('dest')} />, errors.dest)}
      </div>

      {asksTiming && (
        <div style={{ marginTop: 16 }}>
          {!form.cancelled && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              {field('mf-hours', 'Hours late',
                <input id="mf-hours" className="form-input" inputMode="numeric" placeholder="0" value={form.hours} onChange={setNumber('hours', 99)} />, errors.delay)}
              {field('mf-minutes', 'Minutes late',
                <input id="mf-minutes" className="form-input" inputMode="numeric" placeholder="0" value={form.minutes} onChange={setNumber('minutes', 59)} />)}
            </div>
          )}
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 14, fontSize: 14, cursor: 'pointer' }}>
            <input type="checkbox" checked={form.cancelled} onChange={e => set('cancelled', e.target.checked)} />
            The flight was cancelled
          </label>
        </div>
      )}

      <button type="submit" className="btn btn-primary" style={{ width: '100%', height: 46, marginTop: 20, gap: 8 }}>
        Check my rights <ArrowRight size={16} />
      </button>
    </form>
  )
}
