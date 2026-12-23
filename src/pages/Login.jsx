import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Plane, Eye, EyeOff, Mail, Lock, User } from 'lucide-react'
import { useAuthContext, useToast } from '../App.jsx'
import { resetPassword } from '../lib/supabase.js'

export default function Login() {
  const { signIn, signUp, signInWithGoogle } = useAuthContext()
  const navigate = useNavigate()
  const toast    = useToast()
  const [tab,      setTab]      = useState('signin')
  const [loading,  setLoading]  = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [errors,   setErrors]   = useState({})
  const [sentTo,   setSentTo]   = useState('')
  const [form, setForm] = useState({ fullName:'', email:'', password:'', confirm:'' })
  const set = (k, v) => { setForm(p => ({...p, [k]:v})); setErrors(p => ({...p, [k]:''})) }

  const validate = () => {
    const e = {}
    if (!form.email.includes('@'))         e.email    = 'Enter a valid email'
    if (form.password.length < 6)          e.password = 'At least 6 characters'
    if (tab === 'signup') {
      if (!form.fullName.trim())           e.fullName = 'Name is required'
      if (form.password !== form.confirm)  e.confirm  = 'Passwords do not match'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!validate()) return
    setSentTo('')
    setLoading(true)
    const { data, error } = tab === 'signin'
      ? await signIn(form.email, form.password)
      : await signUp(form.email, form.password, form.fullName)
    setLoading(false)
    if (error) toast(error.message || 'Authentication failed', 'error')
    else if (!data.session) setSentTo(form.email) // the account needs its email confirmed first
    else { toast(tab === 'signin' ? 'Welcome back!' : 'Account created', 'success'); navigate('/my-claims') }
  }

  const handleGoogle = async () => {
    const { error } = await signInWithGoogle()
    if (error) toast(error.message, 'error')
  }

  const handleForgot = async () => {
    if (!form.email.includes('@')) { setErrors({ email:'Enter your email first' }); return }
    const { error } = await resetPassword(form.email)
    if (error) toast(error.message, 'error')
    else toast('If this email has an account, a reset link is on its way.', 'success')
  }

  return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', padding:'80px 24px 40px', background:'linear-gradient(175deg, #eef4ff 0%, #f8faff 40%, #ffffff 100%)', position:'relative' }}>
      <div style={{ position:'absolute', inset:0, backgroundImage:`linear-gradient(rgba(37,99,235,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(37,99,235,0.04) 1px, transparent 1px)`, backgroundSize:'48px 48px' }} />

      <motion.div initial={{ opacity:0, y:24 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4 }} style={{ width:'100%', maxWidth:420, position:'relative', zIndex:1 }}>
        {/* Logo */}
        <div style={{ textAlign:'center', marginBottom:32 }}>
          <Link to="/" style={{ display:'inline-flex', alignItems:'center', gap:10, textDecoration:'none' }}>
            <div style={{ width:40, height:40, background:'var(--blue)', borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 4px 16px rgba(37,99,235,0.3)' }}>
              <Plane size={20} color="white" fill="white" />
            </div>
            <span style={{ fontFamily:'Syne', fontWeight:800, fontSize:22, color:'var(--text)' }}>ClaimAir</span>
          </Link>
        </div>

        <div style={{ background:'white', border:'1.5px solid var(--border)', borderRadius:'var(--radius-xl)', padding:'32px', boxShadow:'var(--shadow-lg)' }}>
          {/* Tabs */}
          <div style={{ display:'flex', background:'var(--bg-2)', borderRadius:'var(--radius-md)', padding:4, marginBottom:28 }}>
            {[{id:'signin',label:'Sign in'},{id:'signup',label:'Create account'}].map(({id,label}) => (
              <button key={id} onClick={() => { setTab(id); setErrors({}) }}
                style={{ flex:1, height:38, borderRadius:7, fontSize:14, fontWeight:600, cursor:'pointer', border:'none', transition:'all 0.2s', background:tab===id?'white':'transparent', color:tab===id?'var(--text)':'var(--muted)', boxShadow:tab===id?'var(--shadow-sm)':'none' }}
              >{label}</button>
            ))}
          </div>

          {sentTo && (
            <p className="note note-blue" role="status" style={{ marginBottom:20 }}>
              If <strong>{sentTo}</strong> is new to ClaimAir, open the link we emailed to confirm your account, then sign in.
              If you have used it here before, no email is sent: sign in instead, with Google if that is how you joined.
            </p>
          )}

          <form onSubmit={handleSubmit} noValidate style={{ display:'flex', flexDirection:'column', gap:16 }}>
            {tab === 'signup' && (
              <div className="form-group" style={{ margin:0 }}>
                <label className="form-label" htmlFor="li-name">Full name</label>
                <div style={{ position:'relative' }}>
                  <User size={15} color="var(--muted-2)" style={{ position:'absolute', left:14, top:'50%', transform:'translateY(-50%)', pointerEvents:'none' }} />
                  <input className="form-input" style={{ paddingLeft:38 }} id="li-name" autoComplete="name" placeholder="Priya Sharma" value={form.fullName} onChange={e => set('fullName', e.target.value)} />
                </div>
                {errors.fullName && <div className="form-error">{errors.fullName}</div>}
              </div>
            )}
            <div className="form-group" style={{ margin:0 }}>
              <label className="form-label" htmlFor="li-email">Email address</label>
              <div style={{ position:'relative' }}>
                <Mail size={15} color="var(--muted-2)" style={{ position:'absolute', left:14, top:'50%', transform:'translateY(-50%)', pointerEvents:'none' }} />
                <input className="form-input" style={{ paddingLeft:38 }} id="li-email" autoComplete="email" type="email" placeholder="you@example.com" value={form.email} onChange={e => set('email', e.target.value)} />
              </div>
              {errors.email && <div className="form-error">{errors.email}</div>}
            </div>
            <div className="form-group" style={{ margin:0 }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:7 }}>
                <label className="form-label" htmlFor="li-password" style={{ margin:0 }}>Password</label>
                {tab==='signin' && <button type="button" onClick={handleForgot} style={{ background:'none', border:'none', color:'var(--blue)', fontSize:12, cursor:'pointer', padding:0, fontWeight:600 }}>Forgot password?</button>}
              </div>
              <div style={{ position:'relative' }}>
                <Lock size={15} color="var(--muted-2)" style={{ position:'absolute', left:14, top:'50%', transform:'translateY(-50%)', pointerEvents:'none' }} />
                <input className="form-input" style={{ paddingLeft:38, paddingRight:44 }} id="li-password" autoComplete={tab==='signin'?'current-password':'new-password'} type={showPass?'text':'password'} placeholder="••••••••" value={form.password} onChange={e => set('password', e.target.value)} />
                <button type="button" aria-label={showPass ? 'Hide password' : 'Show password'} onClick={() => setShowPass(v=>!v)} style={{ position:'absolute', right:14, top:'50%', transform:'translateY(-50%)', background:'none', border:'none', cursor:'pointer' }}>
                  {showPass ? <EyeOff size={15} color="var(--muted)" /> : <Eye size={15} color="var(--muted)" />}
                </button>
              </div>
              {errors.password && <div className="form-error">{errors.password}</div>}
            </div>
            {tab==='signup' && (
              <div className="form-group" style={{ margin:0 }}>
                <label className="form-label" htmlFor="li-confirm">Confirm password</label>
                <input id="li-confirm" autoComplete="new-password" className="form-input" type="password" placeholder="••••••••" value={form.confirm} onChange={e => set('confirm', e.target.value)} />
                {errors.confirm && <div className="form-error">{errors.confirm}</div>}
              </div>
            )}
            <motion.button type="submit" whileTap={{ scale:0.97 }} disabled={loading} className="btn btn-primary btn-ripple" style={{ height:46, fontSize:15, gap:10 }}>
              {loading ? <><div className="spinner" />{tab==='signin'?'Signing in...':'Creating account...'}</> : (tab==='signin'?'Sign in':'Create account')}
            </motion.button>
            <div style={{ display:'flex', alignItems:'center', gap:12, color:'var(--muted)', fontSize:13 }}>
              <div style={{ flex:1, height:1, background:'var(--border)' }} />or<div style={{ flex:1, height:1, background:'var(--border)' }} />
            </div>
            <motion.button type="button" whileTap={{ scale:0.97 }} onClick={handleGoogle} className="btn btn-secondary" style={{ height:46, fontSize:14, gap:10 }}>
              <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
              Continue with Google
            </motion.button>
          </form>
        </div>

        <p style={{ textAlign:'center', marginTop:20, fontSize:13, color:'var(--muted)' }}>
          {tab==='signin'?"Don't have an account? ":"Already have an account? "}
          <button onClick={() => setTab(tab==='signin'?'signup':'signin')} style={{ background:'none', border:'none', color:'var(--blue)', cursor:'pointer', fontSize:13, fontWeight:700, padding:0 }}>
            {tab==='signin'?'Create one':'Sign in'}
          </button>
        </p>
      </motion.div>
    </div>
  )
}
