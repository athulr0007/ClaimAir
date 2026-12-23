import React, { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Plus, TrendingUp, CheckCircle, Clock, FileText, Filter } from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import ClaimCard from '../components/ClaimCard.jsx'
import DemoBanner from '../components/DemoBanner.jsx'
import { useAuthContext, useToast } from '../App.jsx'
import { useClaims } from '../hooks/useClaims.js'
import { formatCurrency } from '../lib/rightsEngine.js'

function MetricCard({ icon: Icon, label, value, color }) {
  return (
    <div style={{ background:'white', border:'1.5px solid var(--border)', borderRadius:'var(--radius-lg)', padding:'18px 20px', flex:'1 1 150px', boxShadow:'var(--shadow-sm)' }}>
      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
        <Icon size={16} color={color} />
        <span style={{ fontSize:13, color:'var(--muted)', fontWeight:500 }}>{label}</span>
      </div>
      <div style={{ fontFamily:'JetBrains Mono', fontSize:20, fontWeight:700, color:'var(--text)' }}>{value}</div>
    </div>
  )
}

// Claims can be in different currencies, so add each one up separately
const totals = (claims) => {
  const sums = {}
  for (const c of claims) {
    const amount = Number(c.compensation_amount) || 0
    if (amount) sums[c.currency || 'INR'] = (sums[c.currency || 'INR'] || 0) + amount
    const costs = Number(c.out_of_pocket_total) || 0
    if (costs) sums.INR = (sums.INR || 0) + costs
  }
  const prefix = claims.some(c => c.incident?.cash === 'upTo') ? 'Up to ' : ''
  return prefix + (Object.entries(sums).map(([currency, sum]) => formatCurrency(sum, currency)).join(' + ') || '₹0')
}

const STATUS_FILTERS = { All:'all', 'Not sent':'draft', Sent:'submitted', 'Followed up':'escalated', Paid:'approved', Refused:'rejected' }
const SORT_OPTIONS   = [
  { label:'Newest first',      fn:(a,b) => new Date(b.created_at)-new Date(a.created_at) },
  { label:'Oldest first',      fn:(a,b) => new Date(a.created_at)-new Date(b.created_at) },
  { label:'Amount (high–low)', fn:(a,b) => (b.compensation_amount||0)-(a.compensation_amount||0) },
]

export default function MyClaims({ demo = false }) {
  const { user: account, loading: authLoading } = useAuthContext()
  const user = demo ? null : account
  const toast       = useToast()
  const { claims, loading, error, onDevice, refetch, updateClaim, deleteClaim, importLocalClaims } = useClaims(user, authLoading, demo)
  const [importing, setImporting] = useState(false)

  const [statusFilter, setStatusFilter] = useState('All')
  const [sortIdx,      setSortIdx]      = useState(0)
  const [query,        setQuery]        = useState('')

  const paid    = claims.filter(c => c.status === 'approved')
  const waiting = claims.filter(c => ['submitted','pending','escalated'].includes(c.status))

  const filtered = useMemo(() => claims
    .filter(c => statusFilter==='All' || c.status===STATUS_FILTERS[statusFilter])
    .filter(c => { if (!query) return true; const q=query.toLowerCase(); return (c.flight_number||'').toLowerCase().includes(q)||(c.airline_name||'').toLowerCase().includes(q)||(c.pnr||'').toLowerCase().includes(q) })
    .sort(SORT_OPTIONS[sortIdx].fn)
  , [claims, statusFilter, sortIdx, query])

  const handleStatusUpdate = async (id, status) => {
    const { error: failed } = await updateClaim(id, { status, airline_response_date: new Date().toLocaleDateString('en-CA') })
    if (failed) toast('The status could not be saved. Please try again.', 'error')
    else toast(status === 'approved' ? 'Marked as paid' : 'Marked as refused', 'success')
  }
  const handleDelete = async (id) => {
    const { error: failed } = await deleteClaim(id)
    if (failed) toast('The claim could not be deleted. Please try again.', 'error')
    else toast('Claim deleted', 'info')
  }
  const handleUpdate = async (id, updates) => {
    const { error: failed } = await updateClaim(id, updates)
    if (failed) toast('Your change could not be saved. Please try again.', 'error')
  }
  const handleImport = async () => {
    setImporting(true)
    const { failed } = await importLocalClaims()
    setImporting(false)
    if (failed) toast(`${failed} claim${failed > 1 ? 's' : ''} could not be added. They are still saved in this browser.`, 'error')
    else toast('Claims added to your account', 'success')
  }

  return (
    <div className="page-wrapper" style={{ paddingTop:60, background:'var(--bg-2)', minHeight:'100vh' }}>
      <Navbar />
      <div style={{ maxWidth:860, margin:'0 auto', padding:'40px 16px 80px' }}>

        {demo && <DemoBanner />}

        {/* Header */}
        <motion.div initial={{ opacity:0, y:-10 }} animate={{ opacity:1, y:0 }}
          style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:32, flexWrap:'wrap', gap:16 }}
        >
          <div>
            <h1 style={{ fontFamily:'Syne', fontSize:28, fontWeight:800, color:'var(--text)', marginBottom:4 }}>{demo ? 'Demo dashboard' : 'My Claims'}</h1>
            <p style={{ fontSize:14, color:'var(--muted)' }}>{loading?'Loading...':`${claims.length} claim${claims.length!==1?'s':''} total`}</p>
          </div>
          <Link to="/flight-result" className="btn btn-primary btn-ripple" style={{ textDecoration:'none', gap:8 }}>
            <Plus size={16} /> New claim
          </Link>
        </motion.div>

        {user && onDevice > 0 && (
          <div className="note note-blue" style={{ marginBottom:20, display:'flex', justifyContent:'space-between', alignItems:'center', gap:12, flexWrap:'wrap' }}>
            <span>{onDevice} claim{onDevice > 1 ? 's' : ''} from before you signed in {onDevice > 1 ? 'are' : 'is'} saved in this browser.</span>
            <button onClick={handleImport} disabled={importing} className="btn btn-primary btn-sm">{importing ? 'Adding...' : 'Add to my account'}</button>
          </div>
        )}

        {error && (
          <div className="note note-amber" role="alert" style={{ marginBottom:20, display:'flex', justifyContent:'space-between', alignItems:'center', gap:12, flexWrap:'wrap' }}>
            <span>{error}</span>
            <button onClick={refetch} className="btn btn-secondary btn-sm">Try again</button>
          </div>
        )}

        {/* Metrics */}
        {!loading && claims.length > 0 && (
          <div style={{ display:'flex', gap:12, marginBottom:28, flexWrap:'wrap' }}>
            <MetricCard icon={TrendingUp}  label="Asked for"     value={totals(claims)}  color="var(--blue)" />
            <MetricCard icon={CheckCircle} label="Paid"          value={totals(paid)}    color="#059669" />
            <MetricCard icon={Clock}       label="Waiting reply" value={waiting.length}  color="#d97706" />
          </div>
        )}

        {/* Filters */}
        {!loading && claims.length > 0 && (
          <>
            <div style={{ display:'flex', gap:12, marginBottom:14, flexWrap:'wrap', alignItems:'center' }}>
              <div style={{ position:'relative', flex:1, minWidth:200 }}>
                <Search size={15} color="var(--muted-2)" style={{ position:'absolute', left:14, top:'50%', transform:'translateY(-50%)', pointerEvents:'none' }} />
                <input aria-label="Search claims" className="form-input" style={{ paddingLeft:38, height:40, fontSize:13 }} placeholder="Search flight, airline, PNR..." value={query} onChange={e => setQuery(e.target.value)} />
              </div>
              <select aria-label="Sort claims" className="form-select" style={{ width:170, height:40, fontSize:13 }} value={sortIdx} onChange={e => setSortIdx(Number(e.target.value))}>
                {SORT_OPTIONS.map((o,i) => <option key={i} value={i}>{o.label}</option>)}
              </select>
            </div>
            <div style={{ display:'flex', gap:6, marginBottom:20, flexWrap:'wrap' }}>
              {Object.keys(STATUS_FILTERS).map(s => (
                <button key={s} aria-pressed={statusFilter===s} onClick={() => setStatusFilter(s)}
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
        {!loading && !error && claims.length === 0 && (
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
            {!demo && <p style={{ marginTop:16, fontSize:14 }}><Link to="/demo" style={{ color:'var(--blue)', fontWeight:600 }}>See a demo with sample claims</Link></p>}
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
                <ClaimCard key={claim.id} claim={claim} onStatusUpdate={handleStatusUpdate} onDelete={handleDelete} onUpdate={handleUpdate} />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Not signed in note */}
        {!demo && !user && !authLoading && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }}
            style={{ marginTop:20, padding:'14px 18px', background:'var(--bg-4)', border:'1.5px solid var(--blue-border)', borderRadius:'var(--radius-md)', fontSize:14, color:'var(--blue)', display:'flex', alignItems:'center', gap:10 }}
          >
            <FileText size={15} />
            <span>Claims are saved in this browser only. <Link to="/login" style={{ color:'var(--blue-dark)', fontWeight:700, textDecoration:'underline' }}>Sign in</Link> to keep them in your account.</span>
          </motion.div>
        )}
      </div>
    </div>
  )
}
