import React, { createContext, useContext, useState, useCallback } from 'react'
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useAuth } from './hooks/useAuth.js'

import Landing        from './pages/Landing.jsx'
import Login          from './pages/Login.jsx'
import FlightResult   from './pages/FlightResult.jsx'
import ClaimForm      from './pages/ClaimForm.jsx'
import LetterGenerator from './pages/LetterGenerator.jsx'
import MyClaims       from './pages/MyClaims.jsx'
import Profile        from './pages/Profile.jsx'
import ResetPassword  from './pages/ResetPassword.jsx'

// ─── Auth Context ──────────────────────────────────────────
export const AuthContext = createContext(null)
export const useAuthContext = () => useContext(AuthContext)

// ─── Toast Context ─────────────────────────────────────────
export const ToastContext = createContext(null)
export const useToast = () => useContext(ToastContext)

const pageVariants = {
  initial: { opacity: 0, x: 40 },
  animate: { opacity: 1, x: 0 },
  exit:    { opacity: 0, x: -40 },
}

const pageTransition = { duration: 0.22, ease: 'easeInOut' }

function AnimatedRoutes() {
  const location = useLocation()

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/"                    element={<PageWrapper><Landing /></PageWrapper>} />
        <Route path="/login"               element={<PageWrapper><Login /></PageWrapper>} />
        <Route path="/flight-result"       element={<PageWrapper><FlightResult /></PageWrapper>} />
        <Route path="/claim/new"           element={<PageWrapper><ClaimForm /></PageWrapper>} />
        <Route path="/claim/:id/edit"      element={<PageWrapper><ClaimForm /></PageWrapper>} />
        <Route path="/letter/:claimId"     element={<PageWrapper><LetterGenerator /></PageWrapper>} />
        <Route path="/my-claims"           element={<PageWrapper><MyClaims /></PageWrapper>} />
        <Route path="/demo"                element={<PageWrapper><MyClaims demo /></PageWrapper>} />
        <Route path="/reset-password"      element={<PageWrapper><ResetPassword /></PageWrapper>} />
        <Route path="/profile"             element={<PageWrapper><Profile /></PageWrapper>} />
        <Route path="*"                    element={<PageWrapper><NotFound /></PageWrapper>} />
      </Routes>
    </AnimatePresence>
  )
}

function PageWrapper({ children }) {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={pageTransition}
      style={{ width: '100%' }}
    >
      {children}
    </motion.div>
  )
}

function NotFound() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <div style={{ fontSize: 64 }}>✈</div>
      <h1 style={{ fontFamily: 'Syne', fontSize: 32 }}>Page not found</h1>
      <Link to="/" className="btn btn-primary">Go home</Link>
    </div>
  )
}

// ─── Toast Component ───────────────────────────────────────
function ToastContainer({ toasts, removeToast }) {
  return (
    <div className="toast-container" role="status" aria-live="polite">
      <AnimatePresence>
        {toasts.map(t => (
          <motion.div
            key={t.id}
            className={`toast toast-${t.type}`}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
          >
            <span style={{ flex: 1 }}>{t.message}</span>
            <button
              onClick={() => removeToast(t.id)}
              aria-label="Dismiss"
              style={{ background: 'none', border: 'none', cursor: 'pointer', opacity: 0.6, color: 'inherit', fontSize: 16, padding: '0 4px' }}
            >×</button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

// ─── Root App ──────────────────────────────────────────────
export default function App() {
  const auth = useAuth()
  const [toasts, setToasts] = useState([])

  const addToast = useCallback((message, type = 'info', duration = 4000) => {
    const id = Date.now() + Math.random()
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), duration)
  }, [])

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  return (
    <AuthContext.Provider value={auth}>
      <ToastContext.Provider value={addToast}>
        <BrowserRouter>
          <AnimatedRoutes />
          <ToastContainer toasts={toasts} removeToast={removeToast} />
        </BrowserRouter>
      </ToastContext.Provider>
    </AuthContext.Provider>
  )
}
