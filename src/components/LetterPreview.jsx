import React from 'react'
import { motion } from 'framer-motion'
import { Copy, Download, Mail, RefreshCw, Plane } from 'lucide-react'
import { getAirlineEmail } from '../lib/rightsEngine.js'
import { useToast } from '../App.jsx'

export default function LetterPreview({ letter, claimData, onRegenerate, isGenerating }) {
  const toast = useToast()

  const handleCopy = async () => {
    try { await navigator.clipboard.writeText(letter); toast('Letter copied to clipboard', 'success') }
    catch { toast('Copy failed — select text manually', 'error') }
  }

  const handleDownload = () => {
    const w = window.open('', '_blank')
    w.document.write(`<!DOCTYPE html><html><head>
      <title>Claim Letter — ${claimData?.flightNumber||'ClaimAir'}</title>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet"/>
      <style>body{font-family:'DM Sans',Arial,sans-serif;color:#1a1a1a;background:white;padding:60px;max-width:720px;margin:0 auto;font-size:14px;line-height:1.8;}.header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:40px;padding-bottom:20px;border-bottom:3px solid #2563eb;}.logo{font-weight:800;font-size:18px;color:#2563eb;display:flex;align-items:center;gap:8px;}pre{white-space:pre-wrap;font-family:inherit;font-size:14px;line-height:1.85;}@media print{body{padding:40px;}}</style>
      </head><body>
      <div class="header"><div class="logo">✈ ClaimAir</div><div style="font-size:12px;color:#666">${new Date().toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})}</div></div>
      <pre>${letter}</pre></body></html>`)
    w.document.close(); w.focus()
    setTimeout(() => { w.print(); w.close() }, 400)
  }

  const handleEmail = () => {
    const to  = getAirlineEmail(claimData?.airlineIata||'') || ''
    const sub = encodeURIComponent(`Compensation Claim — Flight ${claimData?.flightNumber||''}, ${claimData?.flightDate||''}`)
    const bod = encodeURIComponent(letter)
    window.location.href = `mailto:${to}?subject=${sub}&body=${bod}`
  }

  const airlineEmail = getAirlineEmail(claimData?.airlineIata||'')

  return (
    <div>
      {/* Paper card */}
      <motion.div initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4 }}
        style={{ background:'#fff', borderRadius:'var(--radius-lg)', padding:'40px 48px', borderTop:'4px solid var(--blue)', boxShadow:'0 8px 40px rgba(15,23,42,0.12)', maxWidth:680, margin:'0 auto' }}
      >
        {/* Letter header */}
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:32 }}>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <div style={{ width:24, height:24, background:'var(--blue)', borderRadius:6, display:'flex', alignItems:'center', justifyContent:'center' }}>
              <Plane size={13} color="white" fill="white" />
            </div>
            <span style={{ fontFamily:'Syne,sans-serif', fontWeight:800, fontSize:14, color:'var(--blue)' }}>ClaimAir</span>
          </div>
          <div style={{ fontSize:12, color:'#666' }}>
            {new Date().toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})}
          </div>
        </div>

        {isGenerating ? (
          <div style={{ minHeight:280, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:16 }}>
            <motion.div animate={{ scale:[1,1.2,1] }} transition={{ repeat:Infinity, duration:1.2 }}
              style={{ width:14, height:14, borderRadius:'50%', background:'var(--blue)' }} />
            <div style={{ color:'#666', fontSize:14, fontWeight:500 }}>Generating your legal claim letter...</div>
            <div style={{ width:'100%', height:3, background:'#f1f5f9', borderRadius:99, overflow:'hidden' }}>
              <motion.div initial={{ width:'0%' }} animate={{ width:'100%' }} transition={{ duration:3.5, ease:'easeInOut' }}
                style={{ height:'100%', background:'var(--blue)', borderRadius:99 }} />
            </div>
          </div>
        ) : (
          <pre className="typewriter-cursor"
            style={{ whiteSpace:'pre-wrap', fontFamily:"'DM Sans',sans-serif", fontSize:13.5, color:'#1a1a1a', lineHeight:1.9, borderLeft:'3px solid #dbeafe', paddingLeft:18 }}
          >{letter}</pre>
        )}
      </motion.div>

      {/* Actions */}
      <div style={{ maxWidth:680, margin:'16px auto 0', background:'white', border:'1.5px solid var(--border)', borderRadius:'var(--radius-lg)', padding:'20px 24px', boxShadow:'var(--shadow-sm)' }}>
        <div style={{ display:'flex', gap:10, flexWrap:'wrap', marginBottom:14 }}>
          <motion.button whileTap={{ scale:0.97 }} onClick={handleCopy} className="btn btn-secondary btn-sm" style={{ flex:1, minWidth:110, gap:6 }}>
            <Copy size={13} /> Copy
          </motion.button>
          <motion.button whileTap={{ scale:0.97 }} onClick={handleDownload} className="btn btn-secondary btn-sm" style={{ flex:1, minWidth:110, gap:6 }}>
            <Download size={13} /> Download PDF
          </motion.button>
          <motion.button whileTap={{ scale:0.97 }} onClick={handleEmail} className="btn btn-primary btn-sm btn-ripple" style={{ flex:1, minWidth:110, gap:6 }}>
            <Mail size={13} /> Send email
          </motion.button>
        </div>
        {onRegenerate && (
          <button onClick={onRegenerate} disabled={isGenerating}
            style={{ background:'none', border:'none', color:'var(--muted)', fontSize:13, cursor:'pointer', display:'flex', alignItems:'center', gap:6, padding:0 }}
          ><RefreshCw size={13} /> Regenerate letter</button>
        )}
      </div>

      {/* Send to */}
      <div style={{ maxWidth:680, margin:'10px auto 0', background:'white', border:'1.5px solid var(--border)', borderRadius:'var(--radius-lg)', padding:'20px 24px', boxShadow:'var(--shadow-sm)' }}>
        <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:14 }}>Send directly to</div>
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {airlineEmail && (
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 14px', background:'var(--bg-2)', borderRadius:8, border:'1px solid var(--border)' }}>
              <div>
                <div style={{ fontSize:13, fontWeight:600, color:'var(--text)' }}>{claimData?.airlineName||'Airline'}</div>
                <div style={{ fontSize:12, color:'var(--blue)', fontFamily:'JetBrains Mono' }}>{airlineEmail}</div>
              </div>
              <a href={`mailto:${airlineEmail}`} className="btn btn-secondary btn-sm" style={{ textDecoration:'none' }}>Open email</a>
            </div>
          )}
          <a href="https://airsewa.gov.in" target="_blank" rel="noreferrer"
            style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 14px', background:'var(--bg-2)', borderRadius:8, border:'1px solid var(--border)', textDecoration:'none', color:'var(--text)' }}
          >
            <div>
              <div style={{ fontSize:13, fontWeight:600 }}>DGCA AirSewa Portal</div>
              <div style={{ fontSize:12, color:'var(--muted)' }}>Official government complaint portal</div>
            </div>
            <span style={{ fontSize:12, color:'var(--blue)', fontWeight:600 }}>Visit →</span>
          </a>
        </div>
      </div>
    </div>
  )
}
