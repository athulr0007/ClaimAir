import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { User, Trash2, Save, ArrowLeft } from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import { useAuthContext, useToast } from '../App.jsx'
import { updateProfile, deleteAccount } from '../lib/supabase.js'
import { localClaims } from '../lib/localClaims.js'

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
  const { user, profile, profileFailed, loading, signOut, refreshProfile } = useAuthContext()
  const toast    = useToast()
  const navigate = useNavigate()
  const [saving,   setSaving]   = useState(false)
  const [saved,    setSaved]    = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [delConfirm, setDelConfirm] = useState(false)
  const [form, setForm] = useState({ full_name:'', phone:'', country:'IN' })

  useEffect(() => {
    if (profile) setForm({ full_name:profile.full_name||'', phone:profile.phone||'', country:profile.country||'IN' })
  }, [profile?.id]) // eslint-disable-line react-hooks/exhaustive-deps -- don't overwrite what is being typed

  if (loading) return <div className="page-wrapper" style={{ paddingTop:60 }}><Navbar /></div>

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
    const { error } = await updateProfile(user.id, { full_name:form.full_name, phone:form.phone, country:form.country })
    setSaving(false)
    if (error) toast('Your profile could not be saved. Please try again.', 'error')
    else { refreshProfile(); setSaved(true); toast('Profile saved', 'success'); setTimeout(() => setSaved(false), 2000) }
  }

  const handleDelete = async () => {
    setDeleting(true)
    const { error } = await deleteAccount()
    if (error) {
      setDeleting(false)
      toast(error.message, 'error')
      return
    }
    localClaims.clear()
    await signOut()
    toast('Your account and claims have been deleted', 'info')
    navigate('/')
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

          {!profile && (
            <div className={`note ${profileFailed ? 'note-amber' : ''}`} role="status" style={{ marginBottom:16 }}>
              {profileFailed ? <>Your details could not be loaded. <button onClick={refreshProfile} className="btn btn-secondary btn-sm" style={{ marginLeft:8 }}>Try again</button></> : 'Loading your details...'}
            </div>
          )}

          {/* Personal details */}
          <Section title="Personal details" icon={<User size={15}/>}>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap:16 }}>
              <div className="form-group" style={{ margin:0 }}>
                <label className="form-label" htmlFor="pf-name">Full name</label>
                <input id="pf-name" disabled={!profile} className="form-input" placeholder="Your full name" value={form.full_name} onChange={e => setForm(f=>({...f,full_name:e.target.value}))} />
              </div>
              <div className="form-group" style={{ margin:0 }}>
                <label className="form-label" htmlFor="pf-phone">Phone number</label>
                <input id="pf-phone" disabled={!profile} className="form-input" placeholder="+91 98765 43210" value={form.phone} onChange={e => setForm(f=>({...f,phone:e.target.value}))} />
              </div>
            </div>
            <div className="form-group" style={{ margin:0 }}>
              <label className="form-label" htmlFor="pf-country">Country</label>
              <select id="pf-country" disabled={!profile} className="form-select" value={form.country} onChange={e => setForm(f=>({...f,country:e.target.value}))}>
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

          {/* Save */}
          <motion.button whileTap={{ scale:0.97 }} onClick={handleSave} disabled={saving || !profile} className="btn btn-primary btn-ripple" style={{ width:'100%', height:46, gap:8, marginBottom:16 }}>
            {saving ? <><div className="spinner" />Saving...</> : saved ? '✓ Saved!' : <><Save size={16} />Save changes</>}
          </motion.button>

          {/* Danger zone */}
          <Section title="Danger zone" icon={<Trash2 size={15}/>} danger>
            <p style={{ fontSize:14, color:'var(--muted)' }}>This permanently deletes your account, claims, letters and photos. It cannot be undone.</p>
            {!delConfirm
              ? <button onClick={() => setDelConfirm(true)} className="btn btn-danger btn-sm">Delete my account</button>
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
