import React, { useState, useRef, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, ChevronDown, LogOut, Settings, FileText, Plane } from 'lucide-react'
import { useAuthContext } from '../App.jsx'
import { useNavScroll } from '../hooks/useScrollAnimation.js'
import { getNotifications, markAllNotificationsRead } from '../lib/supabase.js'

export default function Navbar() {
  const { user, profile, signOut } = useAuthContext()
  const scrolled   = useNavScroll()
  const navigate   = useNavigate()
  const location   = useLocation()
  const [userOpen,   setUserOpen]   = useState(false)
  const [notifOpen,  setNotifOpen]  = useState(false)
  const [notifs,     setNotifs]     = useState([])
  const [unread,     setUnread]     = useState(0)
  const [mobileOpen, setMobileOpen] = useState(false)
  const userRef  = useRef(null)
  const notifRef = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      if (userRef.current  && !userRef.current.contains(e.target))  setUserOpen(false)
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  useEffect(() => {
    if (!user) return
    getNotifications(user.id).then(({ data }) => {
      if (data) { setNotifs(data); setUnread(data.filter(n => !n.read).length) }
    })
  }, [user])

  const handleSignOut = async () => { await signOut(); navigate('/') }

  const handleNotifOpen = async () => {
    setNotifOpen(v => !v)
    if (!notifOpen && user && unread > 0) {
      await markAllNotificationsRead(user.id)
      setUnread(0)
    }
  }

  const initials = (profile?.full_name || user?.email || 'U')
    .split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)

  const isActive = (path) => location.pathname === path

  const navLinks = [
    { to: '/',              label: 'Home' },
    { to: '/flight-result', label: 'Check Flight' },
    { to: '/my-claims',     label: 'My Claims' },
  ]

  return (
    <motion.nav style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000,
      padding: '0 24px', height: 60,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      background: scrolled ? 'rgba(255,255,255,0.97)' : 'rgba(255,255,255,0.92)',
      backdropFilter: 'blur(16px)',
      borderBottom: scrolled ? '1px solid var(--border)' : '1px solid transparent',
      boxShadow: scrolled ? 'var(--shadow-sm)' : 'none',
      transition: 'all 0.3s ease',
    }}>
      {/* Logo */}
      <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
        <div style={{ width: 30, height: 30, background: 'var(--blue)', borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(37,99,235,0.3)' }}>
          <Plane size={15} color="white" fill="white" />
        </div>
        <span style={{ fontFamily: 'Syne', fontWeight: 800, fontSize: 17, color: 'var(--text)' }}>ClaimAir</span>
      </Link>

      {/* Desktop nav */}
      <div style={{ display: 'flex', gap: 2, alignItems: 'center' }} className="desk-nav">
        {navLinks.map(({ to, label }) => (
          <Link key={to} to={to} style={{
            padding: '6px 14px', borderRadius: 8, fontSize: 14, fontWeight: 500,
            color: isActive(to) ? 'var(--blue)' : 'var(--muted)',
            background: isActive(to) ? 'var(--bg-4)' : 'transparent',
            textDecoration: 'none', transition: 'all 0.15s',
          }}
            onMouseEnter={e => { if (!isActive(to)) { e.currentTarget.style.color = 'var(--text)'; e.currentTarget.style.background = 'var(--bg-2)' } }}
            onMouseLeave={e => { if (!isActive(to)) { e.currentTarget.style.color = 'var(--muted)'; e.currentTarget.style.background = 'transparent' } }}
          >{label}</Link>
        ))}
      </div>

      {/* Right side */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {/* Notification bell */}
        {user && (
          <div ref={notifRef} style={{ position: 'relative' }}>
            <button onClick={handleNotifOpen} style={{
              width: 36, height: 36, borderRadius: 8, border: '1.5px solid var(--border)',
              background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', position: 'relative', boxShadow: 'var(--shadow-sm)',
            }}>
              <Bell size={15} color="var(--muted)" />
              {unread > 0 && (
                <motion.span animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 2 }}
                  style={{ position: 'absolute', top: -4, right: -4, width: 16, height: 16, borderRadius: '50%', background: 'var(--red)', color: 'white', fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >{unread > 9 ? '9+' : unread}</motion.span>
              )}
            </button>
            <AnimatePresence>
              {notifOpen && (
                <motion.div initial={{ opacity: 0, y: -8, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.95 }} transition={{ duration: 0.15 }}
                  style={{ position: 'absolute', top: 44, right: 0, width: 300, background: 'white', border: '1.5px solid var(--border)', borderRadius: 12, overflow: 'hidden', boxShadow: 'var(--shadow-lg)' }}
                >
                  <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>Notifications</div>
                  {notifs.length === 0 ? (
                    <div style={{ padding: 24, textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>No notifications yet</div>
                  ) : notifs.slice(0, 5).map(n => (
                    <div key={n.id} style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-3)', fontSize: 13, color: n.read ? 'var(--muted)' : 'var(--text)' }}>
                      <div style={{ fontWeight: 600, marginBottom: 2 }}>{n.title}</div>
                      <div style={{ color: 'var(--muted)', fontSize: 12 }}>{n.message}</div>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* User menu or login */}
        {user ? (
          <div ref={userRef} style={{ position: 'relative' }}>
            <button onClick={() => setUserOpen(v => !v)} style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '5px 10px',
              borderRadius: 8, border: '1.5px solid var(--border)', background: 'white',
              cursor: 'pointer', boxShadow: 'var(--shadow-sm)',
            }}>
              <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'var(--blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: 'white' }}>{initials}</div>
              <ChevronDown size={13} color="var(--muted)" style={{ transform: userOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </button>
            <AnimatePresence>
              {userOpen && (
                <motion.div initial={{ opacity: 0, y: -8, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.95 }} transition={{ duration: 0.15 }}
                  style={{ position: 'absolute', top: 44, right: 0, width: 210, background: 'white', border: '1.5px solid var(--border)', borderRadius: 12, overflow: 'hidden', boxShadow: 'var(--shadow-lg)' }}
                >
                  <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{profile?.full_name || 'User'}</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>{user.email}</div>
                  </div>
                  {[{ to: '/my-claims', icon: FileText, label: 'My Claims' }, { to: '/profile', icon: Settings, label: 'Profile' }].map(({ to, icon: Icon, label }) => (
                    <Link key={to} to={to} onClick={() => setUserOpen(false)}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', fontSize: 14, color: 'var(--text)', textDecoration: 'none', transition: 'background 0.15s' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-2)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <Icon size={14} color="var(--muted)" />{label}
                    </Link>
                  ))}
                  <button onClick={handleSignOut} style={{
                    width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                    padding: '10px 16px', fontSize: 14, color: 'var(--red)',
                    background: 'none', border: 'none', cursor: 'pointer',
                    borderTop: '1px solid var(--border)', transition: 'background 0.15s',
                  }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--red-bg)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <LogOut size={14} /> Sign out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            <Link to="/login" className="btn btn-ghost btn-sm" style={{ textDecoration: 'none' }}>Sign in</Link>
            <Link to="/flight-result" className="btn btn-primary btn-sm btn-ripple" style={{ textDecoration: 'none', borderRadius: 999 }}>Check flight</Link>
          </div>
        )}

        {/* Mobile hamburger */}
        <button onClick={() => setMobileOpen(v => !v)} className="mobile-only"
          style={{ width: 36, height: 36, borderRadius: 8, border: '1.5px solid var(--border)', background: 'white', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, cursor: 'pointer', padding: 10 }}
        >
          <span style={{ display: 'block', width: 16, height: 1.5, background: 'var(--muted)', transition: '0.2s', transform: mobileOpen ? 'translateY(5.5px) rotate(45deg)' : 'none' }} />
          <span style={{ display: 'block', width: 16, height: 1.5, background: 'var(--muted)', opacity: mobileOpen ? 0 : 1, transition: '0.2s' }} />
          <span style={{ display: 'block', width: 16, height: 1.5, background: 'var(--muted)', transition: '0.2s', transform: mobileOpen ? 'translateY(-5.5px) rotate(-45deg)' : 'none' }} />
        </button>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            style={{ position: 'absolute', top: 60, left: 0, right: 0, background: 'white', borderBottom: '1px solid var(--border)', overflow: 'hidden', boxShadow: 'var(--shadow-md)' }}
          >
            <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {navLinks.map(({ to, label }) => (
                <Link key={to} to={to} onClick={() => setMobileOpen(false)}
                  style={{ padding: '10px 14px', borderRadius: 8, fontSize: 15, color: 'var(--text)', textDecoration: 'none', fontWeight: 500 }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-2)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >{label}</Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        @media(max-width:768px){.desk-nav{display:none!important;}}
        @media(min-width:769px){.mobile-only{display:none!important;}}
      `}</style>
    </motion.nav>
  )
}
