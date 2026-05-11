import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { User, Shield, Trash2, Save, ArrowLeft } from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import { useAuthContext, useToast } from '../App.jsx'
import { updateProfile } from '../lib/supabase.js'

function Section({ title, icon, children, danger=false }) {
  return (
    <div style={{ background:'white', border:`1.5px solid ${danger?'#fecaca':'var(--border)'}`, borderRadius:'var(--radius-lg)', padding:'22px 24px', marginBottom:16, boxShadow:'var(--shadow-sm)' }}>
      <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:20 }}>
        <span style={{ color:danger?'var(--red)':'var(--blue)' }}>{icon}</span>
        <h3 style={{ fontFamily:'Syne', fontSize:15, fontWeight:700, color:danger?'var(--red)':'var(--text)' }}>{title}</h3>
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:16 }}>{children}</div>
    </div>
  )
}

export default function Profile() {
  const { user, profile, signOut, refreshProfile } = useAuthContext()
  const toast    = useToast()
  const navigate = useNavigate()
  const [saving,   setSaving]   = useState(false)
  const [saved,    setSaved]    = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [delConfirm, setDelConfirm] = useState(false)
  const [form, setForm] = useState({ full_name:'', phone:'', country:'IN', default_law:'DGCA', notifications:true })

  useEffect(() => {
    if (profile) setForm({ full_name:profile.full_name||'', phone:profile.phone||'', country:profile.country||'IN', default_law:profile.default_law||'DGCA', notifications:true })
  }, [profile])

  if (!user) return (
    <div className="page-wrapper" style={{ paddingTop:60 }}>
      <Navbar />
      <div style={{ maxWidth:480, margin:'80px auto', padding:'0 24px', textAlign:'center' }}>
        <h2 style={{ fontFamily:'Syne', fontSize:22, marginBottom:12 }}>Sign in required</h2>
        <p style={{ color:'var(--muted)', marginBottom:24 }}>Please sign in to view your profile.</p>
        <button onClick={() => navigate('/login')} className="btn btn-primary">Sign in</button>
      </div>
    </div>
  )

  const handleSave = async () => {
    setSaving(true)
    const { error } = await updateProfile(user.id, { full_name:form.full_name, phone:form.phone, country:form.country, default_law:form.default_law })
    setSaving(false)
    if (error) toast('Failed to save: ' + error.message, 'error')
    else { refreshProfile(); setSaved(true); toast('Profile saved', 'success'); setTimeout(() => setSaved(false), 2000) }
  }

  const handleDelete = async () => {
    setDeleting(true)
    localStorage.removeItem('claimair_claims')
    await signOut()
    toast('Account data cleared', 'info')
    navigate('/')
    setDeleting(false)
  }

  const initials = (form.full_name || user.email || 'U').split(' ').map(w => w[0]).join('').toUpperCase().slice(0,2)

  return (
    <div className="page-wrapper" style={{ paddingTop:60, background:'var(--bg-2)', minHeight:'100vh' }}>
      <Navbar />
      <div style={{ maxWidth:600, margin:'0 auto', padding:'40px 24px 80px' }}>
        <motion.div initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }}>
          <button onClick={() => navigate(-1)} style={{ background:'none', border:'none', color:'var(--muted)', cursor:'pointer', display:'flex', alignItems:'center', gap:6, fontSize:13, padding:0, marginBottom:24 }}>
            <ArrowLeft size={14} /> Back
          </button>

          {/* Avatar */}
          <div style={{ display:'flex', alignItems:'center', gap:20, marginBottom:32 }}>
            <div style={{ width:72, height:72, borderRadius:'50%', background:'linear-gradient(135deg, var(--blue), #60a5fa)', display:'flex', alignItems:'center', justifyContent:'center', fontFamily:'Syne', fontSize:26, fontWeight:800, color:'white', boxShadow:'0 4px 20px rgba(37,99,235,0.3)' }}>{initials}</div>
            <div>
              <h1 style={{ fontFamily:'Syne', fontSize:22, fontWeight:800, color:'var(--text)', marginBottom:4 }}>{form.full_name||'Your Profile'}</h1>
              <p style={{ fontSize:14, color:'var(--muted)' }}>{user.email}</p>
            </div>
          </div>

          {/* Personal details */}
          <Section title="Personal details" icon={<User size={15}/>}>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
              <div className="form-group" style={{ margin:0 }}>
                <label className="form-label">Full name</label>
                <input className="form-input" placeholder="Your full name" value={form.full_name} onChange={e => setForm(f=>({...f,full_name:e.target.value}))} onBlur={handleSave} />
              </div>
              <div className="form-group" style={{ margin:0 }}>
                <label className="form-label">Phone number</label>
                <input className="form-input" placeholder="+91 98765 43210" value={form.phone} onChange={e => setForm(f=>({...f,phone:e.target.value}))} onBlur={handleSave} />
              </div>
            </div>
            <div className="form-group" style={{ margin:0 }}>
              <label className="form-label">Country</label>
              <select className="form-select" value={form.country} onChange={e => setForm(f=>({...f,country:e.target.value}))} onBlur={handleSave}>
                <option value="IN">🇮🇳 India</option>
                <option value="GB">🇬🇧 United Kingdom</option>
                <option value="DE">🇩🇪 Germany</option>
                <option value="FR">🇫🇷 France</option>
                <option value="US">🇺🇸 United States</option>
                <option value="AE">🇦🇪 UAE</option>
                <option value="SG">🇸🇬 Singapore</option>
                <option value="AU">🇦🇺 Australia</option>
              </select>
            </div>
          </Section>

          {/* Settings */}
          <Section title="Default settings" icon={<Shield size={15}/>}>
            <div className="form-group" style={{ margin:0 }}>
              <label className="form-label">Default compensation law</label>
              <select className="form-select" value={form.default_law} onChange={e => setForm(f=>({...f,default_law:e.target.value}))} onBlur={handleSave}>
                <option value="DGCA">DGCA — Indian domestic flights</option>
                <option value="EU261">EU261 — European flights</option>
                <option value="Montreal">Montreal Convention — International</option>
                <option value="DOT">US DOT — Flights to/from USA</option>
              </select>
            </div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'14px 0', borderTop:'1px solid var(--border)' }}>
              <div>
                <div style={{ fontSize:14, fontWeight:600, color:'var(--text)', marginBottom:2 }}>Email notifications</div>
                <div style={{ fontSize:12, color:'var(--muted)' }}>Get updates when your claim status changes</div>
              </div>
              <div onClick={() => setForm(f=>({...f,notifications:!f.notifications}))}
                style={{ width:44, height:24, borderRadius:12, cursor:'pointer', transition:'background 0.2s', position:'relative', background:form.notifications?'var(--blue)':'var(--border-2)', border:'1.5px solid transparent' }}
              >
                <div style={{ position:'absolute', top:2, left:form.notifications?22:2, width:16, height:16, borderRadius:'50%', background:'white', transition:'left 0.2s', boxShadow:'var(--shadow-sm)' }} />
              </div>
            </div>
          </Section>

          {/* Save */}
          <motion.button whileTap={{ scale:0.97 }} onClick={handleSave} disabled={saving} className="btn btn-primary btn-ripple" style={{ width:'100%', height:46, gap:8, marginBottom:16 }}>
            {saving ? <><div className="spinner" />Saving...</> : saved ? '✓ Saved!' : <><Save size={16} />Save changes</>}
          </motion.button>

          {/* Danger zone */}
          <Section title="Danger zone" icon={<Trash2 size={15}/>} danger>
            <p style={{ fontSize:14, color:'var(--muted)' }}>This will permanently delete all your claims, letters, and account data. This cannot be undone.</p>
            {!delConfirm
              ? <button onClick={() => setDelConfirm(true)} className="btn btn-danger btn-sm">Delete all my data</button>
              : (
                <motion.div initial={{ opacity:0, y:-6 }} animate={{ opacity:1, y:0 }}>
                  <p style={{ fontSize:14, color:'var(--red)', marginBottom:12, fontWeight:500 }}>Are you absolutely sure? This cannot be undone.</p>
                  <div style={{ display:'flex', gap:8 }}>
                    <button onClick={handleDelete} disabled={deleting} className="btn btn-danger btn-sm">{deleting?'Deleting...':'Yes, delete everything'}</button>
                    <button onClick={() => setDelConfirm(false)} className="btn btn-secondary btn-sm">Cancel</button>
                  </div>
                </motion.div>
              )
            }
          </Section>
        </motion.div>
      </div>
    </div>
  )
}
