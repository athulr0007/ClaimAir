import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, Plane, FileText, Pencil, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatCurrency, CLAIM_TYPE_LABELS, LAW_LABELS } from '../lib/rightsEngine.js'
import { photoLinks } from '../lib/supabase.js'

const STATUS_LABELS = {
  draft:'Not sent', submitted:'Sent', pending:'Sent',
  approved:'Paid', rejected:'Refused', escalated:'Followed up', closed:'Closed',
}
const STATUS_STYLES = {
  draft:     { color:'var(--muted)',   bg:'var(--bg-3)',    border:'var(--border)' },
  submitted: { color:'var(--blue)',    bg:'var(--bg-4)',    border:'var(--blue-border)' },
  pending:   { color:'#d97706',        bg:'#fffbeb',        border:'#fde68a' },
  approved:  { color:'#059669',        bg:'#f0fdf4',        border:'#bbf7d0' },
  rejected:  { color:'#dc2626',        bg:'#fef2f2',        border:'#fecaca' },
  escalated: { color:'#7c3aed',        bg:'#f5f3ff',        border:'#ddd6fe' },
  closed:    { color:'var(--muted-2)', bg:'var(--bg-3)',    border:'var(--border)' },
}

const fmtDate = (d) => {
  if (!d) return '—'
  try { return new Date(d).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' }) }
  catch { return d }
}

export default function ClaimCard({ claim, onStatusUpdate, onDelete, onNotesUpdate }) {
  const [expanded,   setExpanded]   = useState(false)
  const [notes,      setNotes]      = useState(claim.notes || '')
  const [delConfirm, setDelConfirm] = useState(false)
  const [photos,     setPhotos]     = useState([])

  const photoPaths = claim.baggage_claims?.[0]?.photo_urls?.join('\n') || ''
  useEffect(() => {
    if (!expanded || !photoPaths) return
    let stale = false
    photoLinks(photoPaths.split('\n')).then(links => { if (!stale) setPhotos(links) })
    return () => { stale = true }
  }, [expanded, photoPaths])

  const sc = STATUS_STYLES[claim.status] || STATUS_STYLES.draft
  const daysSince = claim.submitted_at ? Math.floor((Date.now() - new Date(claim.submitted_at)) / 86400000) : null
  const showEscalate = ['pending','submitted'].includes(claim.status) && daysSince != null && daysSince >= 14

  return (
    <motion.div layout initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-8 }} transition={{ duration:0.25 }}
      style={{ background:'white', border:'1.5px solid var(--border)', borderRadius:'var(--radius-lg)', overflow:'hidden', boxShadow:'var(--shadow-sm)', transition:'border-color 0.2s' }}
      onMouseEnter={e => e.currentTarget.style.borderColor='var(--blue-border)'}
      onMouseLeave={e => e.currentTarget.style.borderColor='var(--border)'}
    >
      {/* Collapsed header */}
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}
        style={{ width:'100%', textAlign:'left', background:'none', font:'inherit', display:'flex', alignItems:'center', gap:16, padding:'16px 20px', cursor:'pointer', userSelect:'none' }}
      >
        <div style={{ width:38, height:38, borderRadius:9, background:'var(--bg-4)', border:'1.5px solid var(--blue-border)', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:'Syne', fontSize:11, fontWeight:800, color:'var(--blue)' }}>
          {claim.airline_iata || '??'}
        </div>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:3, flexWrap:'wrap' }}>
            <span style={{ fontFamily:'Syne', fontWeight:700, fontSize:15, color:'var(--text)' }}>{claim.flight_number}</span>
            <span style={{ fontSize:12, color:'var(--muted)', fontFamily:'JetBrains Mono' }}>{fmtDate(claim.flight_date)}</span>
          </div>
          <div style={{ fontSize:13, color:'var(--muted)', display:'flex', alignItems:'center', gap:6, flexWrap:'wrap' }}>
            {claim.origin_iata && claim.destination_iata
              ? <><span>{claim.origin_iata}</span><Plane size={12}/><span>{claim.destination_iata}</span></>
              : <span>{claim.airline_name || '—'}</span>
            }
            <span style={{ color:'var(--border-2)' }}>·</span>
            <span>{CLAIM_TYPE_LABELS[claim.claim_type]}</span>
          </div>
        </div>
        <div style={{ textAlign:'right', flexShrink:0 }}>
          {claim.compensation_amount > 0 && (
            <div style={{ fontFamily:'JetBrains Mono', fontSize:15, fontWeight:700, color:'var(--text)', marginBottom:5 }}>
              {claim.incident?.cash === 'upTo' && 'Up to '}{formatCurrency(claim.compensation_amount, claim.currency)}
            </div>
          )}
          <span style={{ fontSize:12, padding:'3px 10px', borderRadius:20, fontWeight:700, background:sc.bg, color:sc.color, border:`1px solid ${sc.border}` }}>
            {STATUS_LABELS[claim.status] || claim.status}
          </span>
        </div>
        <ChevronDown size={16} color="var(--muted)" style={{ transform:expanded?'rotate(180deg)':'none', transition:'transform 0.25s', flexShrink:0 }} />
      </button>

      {/* Expanded body */}
      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height:0, opacity:0 }} animate={{ height:'auto', opacity:1 }} exit={{ height:0, opacity:0 }} transition={{ duration:0.25 }} style={{ overflow:'hidden' }}>
            <div style={{ padding:'0 20px 20px', borderTop:'1px solid var(--border)' }}>

              {/* Details grid */}
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(150px,1fr))', gap:12, marginTop:16, marginBottom:20 }}>
                {[
                  { label:'Passenger', value:claim.passenger_name },
                  { label:'PNR',       value:claim.pnr, mono:true },
                  { label:'Delay',     value:claim.delay_minutes ? `${Math.floor(claim.delay_minutes/60)}h ${claim.delay_minutes%60}m` : null },
                  { label:'Rule',      value:LAW_LABELS[claim.applicable_law] },
                  { label:'Sent',      value:claim.submitted_at && fmtDate(claim.submitted_at) },
                  { label:'Updated',   value:fmtDate(claim.updated_at) },
                ].filter(d => d.value).map(({ label, value, mono }) => (
                  <div key={label}>
                    <div style={{ fontSize:11, color:'var(--muted-2)', textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:4, fontWeight:600 }}>{label}</div>
                    <div style={{ fontSize:13, color:'var(--text)', fontFamily:mono?'JetBrains Mono':'inherit', fontWeight:500 }}>{value}</div>
                  </div>
                ))}
              </div>

              {/* Expenses */}
              {claim.expenses?.length > 0 && (
                <div style={{ marginBottom:16 }}>
                  <div style={{ fontSize:12, color:'var(--muted)', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:8 }}>Expenses</div>
                  <div style={{ background:'var(--bg-2)', borderRadius:10, overflow:'hidden', border:'1px solid var(--border)' }}>
                    {claim.expenses.map((exp, i) => (
                      <div key={exp.id||i} style={{ display:'flex', justifyContent:'space-between', padding:'9px 14px', borderBottom:i<claim.expenses.length-1?'1px solid var(--border)':'none', fontSize:13 }}>
                        <span style={{ color:'var(--muted)' }}>{exp.description||exp.category}</span>
                        <span style={{ fontFamily:'JetBrains Mono', color:'var(--text)', fontWeight:600 }}>₹{Number(exp.amount).toLocaleString('en-IN')}</span>
                      </div>
                    ))}
                    <div style={{ display:'flex', justifyContent:'space-between', padding:'9px 14px', borderTop:'1px solid var(--border-2)', fontWeight:700 }}>
                      <span style={{ fontSize:13, color:'var(--text)' }}>Total</span>
                      <span style={{ fontFamily:'JetBrains Mono', color:'#b45309', fontSize:14 }}>₹{claim.expenses.reduce((s,e) => s+Number(e.amount||0),0).toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Baggage photos */}
              {photos.length > 0 && (
                <div style={{ marginBottom:16 }}>
                  <div style={{ fontSize:12, color:'var(--muted)', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:8 }}>Photos</div>
                  <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                    {photos.map((url,i) => (
                      <img key={i} src={url} alt={`damage ${i+1}`} style={{ width:72, height:72, objectFit:'cover', borderRadius:8, border:'1.5px solid var(--border)' }} />
                    ))}
                  </div>
                </div>
              )}

              {/* Letters */}
              {claim.generated_letters?.length > 0 && (
                <div style={{ marginBottom:16 }}>
                  <div style={{ fontSize:12, color:'var(--muted)', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:8 }}>Letters</div>
                  {claim.generated_letters.map((ltr, i) => (
                    <div key={ltr.id||i} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 14px', background:'var(--bg-2)', borderRadius:8, marginBottom:6, border:'1px solid var(--border)' }}>
                      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                        <FileText size={14} color="var(--blue)" />
                        <span style={{ fontSize:13, color:'var(--text)', fontWeight:500 }}>{ltr.letter_type==='escalation'?'Follow-up':'Claim'} letter, version {ltr.version||1}</span>
                        <span style={{ fontSize:11, color:'var(--muted)' }}>{fmtDate(ltr.generated_at)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Notes */}
              <div style={{ marginBottom:18 }}>
                <div style={{ fontSize:12, color:'var(--muted)', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:8 }}>Notes</div>
                <textarea aria-label="Notes about this claim" className="form-textarea" placeholder="Add notes about this claim..."
                  value={notes} onChange={e => setNotes(e.target.value)}
                  onBlur={() => { if (notes !== (claim.notes || '')) onNotesUpdate?.(claim.id, notes) }}
                  style={{ minHeight:70, fontSize:13 }}
                />
              </div>

              {/* Actions */}
              <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                <Link to={`/letter/${claim.id}`} className="btn btn-primary btn-sm btn-ripple" style={{ textDecoration:'none', gap:6 }}>
                  <FileText size={13} /> {claim.generated_letters?.length ? 'View letter' : 'Write letter'}
                </Link>
                <Link to={`/claim/${claim.id}/edit`} className="btn btn-secondary btn-sm"><Pencil size={13} /> Edit</Link>
                {!['draft','approved'].includes(claim.status) && (
                  <button onClick={() => onStatusUpdate?.(claim.id,'approved')} className="btn btn-sm"
                    style={{ background:'#f0fdf4', color:'#059669', border:'1px solid #bbf7d0' }}>✓ Airline paid</button>
                )}
                {!['draft','rejected','approved'].includes(claim.status) && (
                  <button onClick={() => onStatusUpdate?.(claim.id,'rejected')} className="btn btn-sm"
                    style={{ background:'#fef2f2', color:'#dc2626', border:'1px solid #fecaca' }}>✕ Airline refused</button>
                )}
                {showEscalate && (
                  <Link to={`/letter/${claim.id}?escalate=true`} className="btn btn-sm"
                    style={{ background:'#f5f3ff', color:'#7c3aed', border:'1px solid #ddd6fe', textDecoration:'none' }}>Write follow-up</Link>
                )}
                <button onClick={() => setDelConfirm(true)} className="btn btn-danger btn-sm" style={{ marginLeft:'auto' }}>
                  <Trash2 size={13} /> Delete
                </button>
              </div>

              {/* Delete confirm */}
              <AnimatePresence>
                {delConfirm && (
                  <motion.div initial={{ opacity:0, y:-6 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-6 }}
                    style={{ marginTop:12, padding:'14px 16px', background:'#fef2f2', border:'1px solid #fecaca', borderRadius:'var(--radius-md)' }}
                  >
                    <div style={{ fontSize:14, color:'var(--text)', marginBottom:12 }}>Delete this claim permanently? This cannot be undone.</div>
                    <div style={{ display:'flex', gap:8 }}>
                      <button onClick={() => onDelete?.(claim.id)} className="btn btn-danger btn-sm">Yes, delete</button>
                      <button onClick={() => setDelConfirm(false)} className="btn btn-secondary btn-sm">Cancel</button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
