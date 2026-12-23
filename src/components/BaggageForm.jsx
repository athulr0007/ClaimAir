import React, { useRef, useState } from 'react'
import { Upload, X } from 'lucide-react'
import YesNo from './YesNo.jsx'

const MAX_PHOTOS = 5
const MAX_BYTES = 5 * 1024 * 1024

/* `photos` are { key, url, file } for new ones and { key, url, path } for saved ones */
export default function BaggageForm({ data, onChange, photos, onPhotosChange, canUpload, international }) {
  const [dragging, setDragging] = useState(false)
  const [problem, setProblem] = useState('')
  const inputRef = useRef(null)

  const update = (field, value) => onChange(prev => ({ ...prev, [field]: value }))

  const addFiles = (files) => {
    const chosen = Array.from(files)
    const valid = chosen.filter(f => f.type.startsWith('image/') && f.size <= MAX_BYTES)
    const added = valid.slice(0, MAX_PHOTOS - photos.length)
    setProblem(added.length < chosen.length ? `Some files were left out. Add up to ${MAX_PHOTOS} photos of 5 MB or less.` : '')
    onPhotosChange(prev => [...prev, ...added.map(file => ({ key: crypto.randomUUID(), file, url: URL.createObjectURL(file) }))])
  }

  const input = (field, label, props = {}) => (
    <div>
      <label className="form-label" htmlFor={`bag-${field}`}>{label}</label>
      <input id={`bag-${field}`} className="form-input" value={data[field] ?? ''} onChange={e => update(field, e.target.value)} {...props} />
    </div>
  )

  return (
    <>
      <div className="form-grid">
        <div>
          <label className="form-label" htmlFor="bag-damage_type">What went wrong? *</label>
          <select id="bag-damage_type" className="form-select" value={data.damage_type || ''} onChange={e => update('damage_type', e.target.value)}>
            <option value="">Choose one</option>
            <option value="damaged">The bag was damaged</option>
            <option value="lost">The bag never arrived</option>
            <option value="delayed">The bag arrived late</option>
            <option value="pilfered">Items were taken from the bag</option>
          </select>
        </div>
        {input('estimated_value', 'What is your loss worth? (₹) *', { type: 'number', min: 0, inputMode: 'decimal', placeholder: 'e.g. 8000' })}
        {input('bag_brand', 'Bag brand', { placeholder: 'e.g. Samsonite, VIP' })}
        {input('bag_color', 'Bag colour', { placeholder: 'e.g. navy blue' })}
      </div>
      {input('bag_description', 'Bag description', { placeholder: 'e.g. large hard-shell trolley case' })}

      <div className="form-grid">
        <YesNo label="Did you file a report (PIR) at the airport?" value={data.pir_filed ?? null} onChange={v => update('pir_filed', v)} />
        {data.pir_filed && input('pir_reference', 'PIR reference number', { placeholder: 'e.g. BOM6E12345' })}
      </div>

      <div>
        <label className="form-label" htmlFor="bag-items">Items damaged or missing</label>
        <textarea id="bag-items" className="form-textarea" maxLength={500} placeholder="List each item and what it was worth" value={data.items_damaged || ''} onChange={e => update('items_damaged', e.target.value)} />
      </div>

      <div>
        <div className="form-label">Photos (up to {MAX_PHOTOS})</div>
        {canUpload ? (
          <>
            <button type="button" onClick={() => inputRef.current.click()} disabled={photos.length >= MAX_PHOTOS}
              onDragOver={e => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={e => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files) }}
              style={{
                width: '100%', border: `2px dashed ${dragging ? 'var(--blue)' : 'var(--border-2)'}`, borderRadius: 'var(--radius-md)',
                padding: '24px 20px', background: dragging ? 'var(--blue-subtle)' : 'var(--bg-2)', color: 'var(--text)', fontSize: 14,
              }}
            >
              <Upload size={22} color="var(--muted)" style={{ display: 'block', margin: '0 auto 8px' }} />
              {photos.length >= MAX_PHOTOS ? 'You have added the maximum' : 'Add photos, 5 MB or less each'}
            </button>
            <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={e => { addFiles(e.target.files); e.target.value = '' }} />
          </>
        ) : (
          <p className="note">Sign in to store photos with your claim. You can still attach them yourself when you email the airline.</p>
        )}
        {problem && <div className="form-error" role="alert">{problem}</div>}
        {photos.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: 10, marginTop: 12 }}>
            {photos.map((photo, i) => (
              <div key={photo.key} style={{ position: 'relative', borderRadius: 8, overflow: 'hidden', aspectRatio: '1', background: 'var(--bg-3)' }}>
                {photo.url && <img src={photo.url} alt={`Baggage photo ${i + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => onPhotosChange(prev => prev.filter(p => p.key !== photo.key))}
                  style={{ position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: '50%', background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                ><X size={14} color="white" /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {international && (
        <p className="note note-amber">
          On international flights, complain to the airline in writing within <strong>7 days</strong> of receiving a damaged bag, or <strong>21 days</strong> of getting a late one back.
        </p>
      )}
    </>
  )
}
