import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthContext, useToast } from '../App.jsx'
import { updatePassword } from '../lib/supabase.js'

/* Opened from the link in the password reset email, which signs the visitor in */
export default function ResetPassword() {
  const { user, loading } = useAuthContext()
  const toast    = useToast()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm,  setConfirm]  = useState('')
  const [error,    setError]    = useState('')
  const [saving,   setSaving]   = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (password.length < 6) return setError('Use at least 6 characters')
    if (password !== confirm) return setError('The passwords do not match')
    setSaving(true)
    const { error: failed } = await updatePassword(password)
    setSaving(false)
    if (failed) return setError(failed.message)
    toast('Password changed', 'success')
    navigate('/my-claims')
  }

  return (
    <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'var(--bg-2)' }}>
      <div className="form-card" style={{ width: '100%', maxWidth: 420, margin: 0 }}>
        {loading ? <div className="skeleton" style={{ height: 200 }} /> : !user ? (
          <>
            <h1 style={{ fontSize: 22, marginBottom: 8 }}>This link has expired</h1>
            <p style={{ color: 'var(--muted)', marginBottom: 20 }}>Reset links work once and only for a short time. Ask for a new one from the sign-in page.</p>
            <Link to="/login" className="btn btn-primary">Go to sign in</Link>
          </>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h1 style={{ fontSize: 22 }}>Choose a new password</h1>
            <div>
              <label className="form-label" htmlFor="rp-new">New password</label>
              <input id="rp-new" className="form-input" type="password" autoComplete="new-password" value={password} onChange={e => { setPassword(e.target.value); setError('') }} />
            </div>
            <div>
              <label className="form-label" htmlFor="rp-confirm">Repeat it</label>
              <input id="rp-confirm" className="form-input" type="password" autoComplete="new-password" value={confirm} onChange={e => { setConfirm(e.target.value); setError('') }} />
            </div>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button type="submit" disabled={saving} className="btn btn-primary" style={{ height: 46 }}>{saving ? 'Saving...' : 'Save password'}</button>
          </form>
        )}
      </div>
    </main>
  )
}
