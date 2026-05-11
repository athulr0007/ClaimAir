import React, { useState, useMemo, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion, AnimatePresence, useInView } from 'framer-motion'
import { Search, Plus, TrendingUp, CheckCircle, Clock, FileText, Filter } from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import ClaimCard from '../components/ClaimCard.jsx'
import { useAuthContext, useToast } from '../App.jsx'
import { useClaims } from '../hooks/useClaims.js'
import { useCountUp } from '../hooks/useScrollAnimation.js'
import { formatCurrency } from '../lib/rightsEngine.js'

function MetricCard({ icon: Icon, label, value, color, trigger }) {
  const num = useCountUp(typeof value === 'number' ? value : 0, 1800, trigger)
  return (
    <div style={{ background:'white', border:'1.5px solid var(--border)', borderRadius:'var(--radius-lg)', padding:'20px 24px', flex:1, minWidth:160, boxShadow:'var(--shadow-sm)' }}>
      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:12 }}>
        <div style={{ width:34, height:34, borderRadius:9, background:`${color}15`, display:'flex', alignItems:'center', justifyContent:'center' }}>
          <Icon size={16} color={color} />
        </div>
        <span style={{ fontSize:13, color:'var(--muted)', fontWeight:500 }}>{label}</span>
      </div>
      <div style={{ fontFamily:'JetBrains Mono', fontSize:24, fontWeight:700, color:'var(--text)' }}>
        {label.toLowerCase().includes('rate') ? `${num}%` : num.toLocaleString('en-IN')}
      </div>
    </div>
  )
}

const STATUS_FILTERS = ['All','Pending','Approved','Rejected','Draft','Submitted','Escalated']
const SORT_OPTIONS   = [
  { label:'Newest first',      fn:(a,b) => new Date(b.created_at)-new Date(a.created_at) },
  { label:'Oldest first',      fn:(a,b) => new Date(a.created_at)-new Date(b.created_at) },
  { label:'Amount (high–low)', fn:(a,b) => (b.compensation_amount||0)-(a.compensation_amount||0) },
]

export default function MyClaims() {
  const { user }    = useAuthContext()
  const toast       = useToast()
  const navigate    = useNavigate()
  const { claims, loading, updateClaim, deleteClaim } = useClaims(user)
  const statsRef    = useRef(null)
  const statsInView = useInView(statsRef, { once:true })

  const [statusFilter, setStatusFilter] = useState('All')
  const [sortIdx,      setSortIdx]      = useState(0)
  const [query,        setQuery]        = useState('')

  const totalClaimed   = claims.reduce((s,c) => s + (Number(c.compensation_amount)||0), 0)
  const totalRecovered = claims.filter(c => c.status==='approved').reduce((s,c) => s + (Number(c.compensation_amount)||0), 0)
  const successRate    = claims.length ? Math.round((claims.filter(c=>c.status==='approved').length/claims.length)*100) : 0
  const activeClaims   = claims.filter(c => !['closed','draft'].includes(c.status)).length

  const filtered = useMemo(() => claims
    .filter(c => statusFilter==='All' || c.status===statusFilter.toLowerCase())
    .filter(c => { if (!query) return true; const q=query.toLowerCase(); return (c.flight_number||'').toLowerCase().includes(q)||(c.airline_name||'').toLowerCase().includes(q)||(c.pnr||'').toLowerCase().includes(q) })
    .sort(SORT_OPTIONS[sortIdx].fn)
  , [claims, statusFilter, sortIdx, query])

  const handleStatusUpdate = async (id, status) => {
    const { error } = await updateClaim(id, { status })
    if (error) toast('Failed to update status', 'error')
    else toast(`Claim marked as ${status}`, 'success')
  }
  const handleDelete = async (id) => {
    const { error } = await deleteClaim(id)
    if (error) toast('Failed to delete claim', 'error')
    else toast('Claim deleted', 'info')
  }
  const handleNotesUpdate = async (id, notes) => { await updateClaim(id, { notes }) }

  return (
    <div className="page-wrapper" style={{ paddingTop:60, background:'var(--bg-2)', minHeight:'100vh' }}>
      <Navbar />
      <div style={{ maxWidth:860, margin:'0 auto', padding:'40px 24px 80px' }}>

        {/* Header */}
        <motion.div initial={{ opacity:0, y:-10 }} animate={{ opacity:1, y:0 }}
          style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:32, flexWrap:'wrap', gap:16 }}
        >
          <div>
            <h1 style={{ fontFamily:'Syne', fontSize:28, fontWeight:800, color:'var(--text)', marginBottom:4 }}>My Claims</h1>
            <p style={{ fontSize:14, color:'var(--muted)' }}>{loading?'Loading...':`${claims.length} claim${claims.length!==1?'s':''} total`}</p>
          </div>
          <Link to="/flight-result" className="btn btn-primary btn-ripple" style={{ textDecoration:'none', gap:8 }}>
            <Plus size={16} /> New claim
          </Link>
        </motion.div>

        {/* Metrics */}
        {!loading && claims.length > 0 && (
          <div ref={statsRef} style={{ display:'flex', gap:12, marginBottom:28, flexWrap:'wrap' }}>
            <MetricCard icon={TrendingUp}  label="Total claimed"   value={totalClaimed}   color="var(--blue)"  trigger={statsInView} />
            <MetricCard icon={CheckCircle} label="Total recovered" value={totalRecovered} color="var(--green)" trigger={statsInView} />
            <MetricCard icon={TrendingUp}  label="Success rate"    value={successRate}    color="#d97706"      trigger={statsInView} />
            <MetricCard icon={Clock}       label="Active claims"   value={activeClaims}   color="var(--red)"   trigger={statsInView} />
          </div>
        )}

        {/* Filters */}
        {!loading && claims.length > 0 && (
          <>
            <div style={{ display:'flex', gap:12, marginBottom:14, flexWrap:'wrap', alignItems:'center' }}>
              <div style={{ position:'relative', flex:1, minWidth:200 }}>
                <Search size={15} color="var(--muted-2)" style={{ position:'absolute', left:14, top:'50%', transform:'translateY(-50%)', pointerEvents:'none' }} />
                <input className="form-input" style={{ paddingLeft:38, height:40, fontSize:13 }} placeholder="Search flight, airline, PNR..." value={query} onChange={e => setQuery(e.target.value)} />
              </div>
              <select className="form-select" style={{ width:170, height:40, fontSize:13 }} value={sortIdx} onChange={e => setSortIdx(Number(e.target.value))}>
                {SORT_OPTIONS.map((o,i) => <option key={i} value={i}>{o.label}</option>)}
              </select>
            </div>
            <div style={{ display:'flex', gap:6, marginBottom:20, flexWrap:'wrap' }}>
              {STATUS_FILTERS.map(s => (
                <button key={s} onClick={() => setStatusFilter(s)}
                  style={{ padding:'5px 14px', borderRadius:999, fontSize:13, cursor:'pointer', transition:'all 0.18s', border:'1.5px solid var(--border)', background:statusFilter===s?'var(--blue)':'white', color:statusFilter===s?'white':'var(--muted)', fontWeight:statusFilter===s?700:500 }}
                >{s}</button>
              ))}
            </div>
          </>
        )}

        {/* Loading */}
        {loading && (
          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            {[1,2,3].map(i => <div key={i} className="skeleton" style={{ height:72, borderRadius:'var(--radius-lg)' }} />)}
          </div>
        )}

        {/* Empty state */}
        {!loading && claims.length === 0 && (
          <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }}
            style={{ textAlign:'center', padding:'80px 24px', background:'white', border:'1.5px solid var(--border)', borderRadius:'var(--radius-xl)', boxShadow:'var(--shadow-sm)' }}
          >
            <div style={{ width:72, height:72, borderRadius:'50%', background:'var(--bg-4)', border:'2px solid var(--blue-border)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 20px' }}>
              <FileText size={28} color="var(--blue)" />
            </div>
            <h2 style={{ fontFamily:'Syne', fontSize:22, fontWeight:700, color:'var(--text)', marginBottom:10 }}>No claims yet</h2>
            <p style={{ color:'var(--muted)', fontSize:15, marginBottom:24, maxWidth:340, margin:'0 auto 24px' }}>
              Was your flight delayed or cancelled? Check if you're owed compensation.
            </p>
            <Link to="/flight-result" className="btn btn-primary btn-ripple" style={{ gap:8, textDecoration:'none' }}>
              <Plus size={16} /> Check your first flight
            </Link>
          </motion.div>
        )}

        {/* No filter results */}
        {!loading && claims.length > 0 && filtered.length === 0 && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }}
            style={{ textAlign:'center', padding:'48px 24px', background:'white', border:'1.5px solid var(--border)', borderRadius:'var(--radius-lg)' }}
          >
            <Filter size={28} color="var(--muted)" style={{ marginBottom:12 }} />
            <p style={{ color:'var(--muted)', fontSize:15, marginBottom:14 }}>No claims match your filter.</p>
            <button onClick={() => { setStatusFilter('All'); setQuery('') }} className="btn btn-secondary btn-sm">Clear filters</button>
          </motion.div>
        )}

        {/* Claims */}
        <AnimatePresence>
          {!loading && filtered.length > 0 && (
            <motion.div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {filtered.map(claim => (
                <ClaimCard key={claim.id} claim={claim} onStatusUpdate={handleStatusUpdate} onDelete={handleDelete} onNotesUpdate={handleNotesUpdate} />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Not signed in note */}
        {!user && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }}
            style={{ marginTop:20, padding:'14px 18px', background:'var(--bg-4)', border:'1.5px solid var(--blue-border)', borderRadius:'var(--radius-md)', fontSize:14, color:'var(--blue)', display:'flex', alignItems:'center', gap:10 }}
          >
            <FileText size={15} />
            Claims saved locally. <Link to="/login" style={{ color:'var(--blue-dark)', fontWeight:700, textDecoration:'underline' }}>Sign in</Link> to sync across devices.
          </motion.div>
        )}
      </div>
    </div>
  )
}
