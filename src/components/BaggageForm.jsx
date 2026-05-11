import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, X, Image, AlertCircle } from 'lucide-react'

export default function BaggageForm({ data, onChange, onPhotoUpload }) {
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)

  const update = (field, value) => onChange({ ...data, [field]: value })

  const handleFiles = async (files) => {
    const valid = Array.from(files).filter(f => f.type.startsWith('image/') && f.size <= 5 * 1024 * 1024)
    if (!valid.length) return
    setUploading(true)
    for (const file of valid.slice(0, 5 - (data.photo_urls || []).length)) {
      const url = await onPhotoUpload?.(file)
      if (url) update('photo_urls', [...(data.photo_urls || []), url])
      else {
        // local preview fallback
        const reader = new FileReader()
        reader.onload = (e) => update('photo_urls', [...(data.photo_urls || []), e.target.result])
        reader.readAsDataURL(file)
      }
    }
    setUploading(false)
  }

  const removePhoto = (i) => {
    const urls = [...(data.photo_urls || [])]
    urls.splice(i, 1)
    update('photo_urls', urls)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label">Bag brand</label>
          <input className="form-input" placeholder="e.g. Samsonite, VIP" value={data.bag_brand || ''} onChange={e => update('bag_brand', e.target.value)} />
        </div>
        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label">Bag color</label>
          <input className="form-input" placeholder="e.g. Black, Navy Blue" value={data.bag_color || ''} onChange={e => update('bag_color', e.target.value)} />
        </div>
      </div>

      <div className="form-group" style={{ margin: 0 }}>
        <label className="form-label">Bag description</label>
        <input className="form-input" placeholder="e.g. Large hardshell trolley suitcase, 28 inch" value={data.bag_description || ''} onChange={e => update('bag_description', e.target.value)} />
      </div>

      <div className="form-group" style={{ margin: 0 }}>
        <label className="form-label">Type of issue</label>
        <select className="form-select" value={data.damage_type || ''} onChange={e => update('damage_type', e.target.value)}>
          <option value="">Select issue type</option>
          <option value="damaged">Damaged — bag physically broken/torn</option>
          <option value="lost">Lost — bag never arrived</option>
          <option value="delayed">Delayed — bag arrived late</option>
          <option value="pilfered">Pilfered — items stolen from bag</option>
        </select>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label">Was a PIR filed at airport?</label>
          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            {['Yes', 'No'].map(v => (
              <button key={v} type="button"
                onClick={() => update('pir_filed', v === 'Yes')}
                style={{
                  flex: 1, height: 44, borderRadius: 'var(--radius-md)', fontSize: 14, fontWeight: 500, cursor: 'pointer',
                  background: (data.pir_filed === true && v === 'Yes') || (data.pir_filed === false && v === 'No') ? 'var(--blue)' : 'var(--bg-2)',
                  color: 'white', border: '1px solid var(--border-2)', transition: 'all 0.2s',
                }}
              >{v}</button>
            ))}
          </div>
        </div>
        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label">Estimated value (₹)</label>
          <input className="form-input" type="number" placeholder="0" value={data.estimated_value || ''} onChange={e => update('estimated_value', e.target.value)} />
        </div>
      </div>

      <AnimatePresence>
        {data.pir_filed && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="form-group" style={{ margin: 0 }}>
            <label className="form-label">PIR reference number</label>
            <input className="form-input" placeholder="e.g. BOM6E12345" value={data.pir_reference || ''} onChange={e => update('pir_reference', e.target.value)} />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="form-group" style={{ margin: 0 }}>
        <label className="form-label">Items damaged or missing</label>
        <textarea className="form-textarea" placeholder="List the items that were damaged or stolen from your bag..." value={data.items_damaged || ''} onChange={e => update('items_damaged', e.target.value)} />
      </div>

      {/* Photo upload */}
      <div>
        <label className="form-label">Damage photos (max 5, 5MB each)</label>
        <div
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={e => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files) }}
          onClick={() => document.getElementById('baggage-file-input').click()}
          style={{
            border: `2px dashed ${dragging ? 'var(--blue)' : 'var(--border-2)'}`,
            borderRadius: 'var(--radius-md)', padding: '28px 20px',
            textAlign: 'center', cursor: 'pointer',
            background: dragging ? 'var(--blue-subtle)' : 'var(--bg-2)',
            transition: 'all 0.2s',
          }}
        >
          {uploading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
              <div className="spinner" />
              <span style={{ color: 'var(--muted)', fontSize: 14 }}>Uploading...</span>
            </div>
          ) : (
            <>
              <Upload size={24} color="var(--muted)" style={{ marginBottom: 8 }} />
              <div style={{ fontSize: 14, color: 'var(--text)', marginBottom: 4 }}>Drop photos here or click to browse</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>JPG, PNG up to 5MB each</div>
            </>
          )}
        </div>
        <input id="baggage-file-input" type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={e => handleFiles(e.target.files)} />

        {(data.photo_urls || []).length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: 10, marginTop: 12 }}>
            {data.photo_urls.map((url, i) => (
              <div key={i} style={{ position: 'relative', borderRadius: 8, overflow: 'hidden', aspectRatio: '1', background: 'var(--bg-2)' }}>
                <img src={url} alt={`photo ${i + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                <button
                  type="button"
                  onClick={() => removePhoto(i)}
                  style={{
                    position: 'absolute', top: 4, right: 4, width: 20, height: 20, borderRadius: '50%',
                    background: 'rgba(0,0,0,0.7)', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <X size={11} color="white" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{
        display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 16px',
        background: 'var(--amber-bg)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 'var(--radius-md)',
      }}>
        <AlertCircle size={15} color="var(--amber)" style={{ flexShrink: 0, marginTop: 2 }} />
        <p style={{ fontSize: 12, color: 'var(--amber)', lineHeight: 1.5 }}>
          For international flights, you must file a PIR within <strong>7 days</strong> of baggage damage, or <strong>21 days</strong> for delayed baggage.
        </p>
      </div>
    </div>
  )
}
