import React, { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ScanLine } from 'lucide-react'
import { parseBoardingPass, rememberScan } from '../lib/boardingPass.js'

/* Reads the barcode in a photo of a boarding pass and opens that flight */
export default function BoardingPassScan({ claimType = 'delay' }) {
  const navigate = useNavigate()
  const input = useRef(null)
  const [reading, setReading] = useState(false)
  const [problem, setProblem] = useState('')
  const [pass, setPass] = useState(null) // set when the pass has several flights to choose from

  const open = (name, leg) => {
    rememberScan(name, leg)
    const params = new URLSearchParams({ flight: leg.flight, ...(leg.date ? { date: leg.date } : {}), type: claimType })
    setPass(null)
    navigate(`/flight-result?${params}`)
  }

  const read = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setReading(true)
    setProblem('')
    setPass(null)
    let texts = null
    try {
      const { barcodeTexts } = await import('../lib/scanBarcode.js')
      texts = await barcodeTexts(file)
    } catch (error) { console.error('Reading the barcode failed', error) }
    setReading(false)

    const found = (texts || []).map(text => parseBoardingPass(text)).find(Boolean)
    if (!texts) setProblem('This photo could not be opened. Try a JPG or PNG, or type the flight number.')
    else if (!found) setProblem(texts.length ? 'That barcode is not from a boarding pass.' : 'No barcode found. Take a sharp, straight photo of the whole barcode, or type the flight number.')
    else if (found.legs.length === 1) open(found.name, found.legs[0])
    else setPass(found)
  }

  return (
    <div>
      <input ref={input} type="file" accept="image/*" hidden onChange={read} data-testid="boarding-pass" />
      <button type="button" onClick={() => input.current.click()} disabled={reading} className="btn btn-ghost btn-sm">
        {reading ? <><div className="spinner spinner-dark" /> Reading...</> : <><ScanLine size={14} /> Scan a boarding pass</>}
      </button>
      <span style={{ fontSize: 12, color: 'var(--muted)', marginLeft: 10 }}>The photo stays on your device.</span>
      {problem && <p role="alert" className="form-error" style={{ marginTop: 8 }}>{problem}</p>}
      {pass && (
        <div role="group" aria-label="Choose a flight" style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 13 }}>
          Which flight?
          {pass.legs.map(leg => (
            <button key={leg.flight + leg.origin} type="button" onClick={() => open(pass.name, leg)} className="btn btn-secondary btn-sm">{leg.flight}, {leg.origin} to {leg.dest}</button>
          ))}
        </div>
      )}
    </div>
  )
}
