import React, { useRef } from 'react'
import { motion } from 'framer-motion'
import { Shield, ArrowRight, AlertCircle } from 'lucide-react'
import { useScrollAnimation, useCountUp } from '../hooks/useScrollAnimation.js'
import { formatCurrency } from '../lib/rightsEngine.js'

export default function RightsCalculator({ rights, onStartClaim }) {
  const { ref, isVisible } = useScrollAnimation()
  const count = useCountUp(rights?.amount || 0, 1500, isVisible && rights?.eligible)

  if (!rights) return null

  return (
    <motion.div ref={ref}
      initial={{ opacity: 0, scale: 0.97 }}
      animate={isVisible ? { opacity: 1, scale: 1 } : {}}
      transition={{ duration: 0.4 }}
    >
      {rights.eligible ? (
        <div style={{
          background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
          border: '1.5px solid var(--blue-border)',
          borderRadius: 'var(--radius-lg)', padding: 24,
          position: 'relative', overflow: 'hidden',
        }}>
          {/* Decorative circle */}
          <div style={{ position: 'absolute', top: -40, right: -40, width: 160, height: 160, borderRadius: '50%', background: 'rgba(37,99,235,0.07)', pointerEvents: 'none' }} />

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 18 }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--bg-4)', border: '1.5px solid var(--blue-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Shield size={20} color="var(--blue)" />
            </div>
            <div>
              <div style={{ fontSize: 13, color: 'var(--muted)', fontWeight: 500, marginBottom: 4 }}>You may be entitled to</div>
              <div style={{ fontFamily: 'JetBrains Mono', fontSize: 38, fontWeight: 700, color: 'var(--blue)', lineHeight: 1 }}>
                {formatCurrency(count, rights.currency)}
              </div>
            </div>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', borderRadius: 20, background: 'white', border: '1px solid var(--blue-border)', fontSize: 12, color: 'var(--blue)', fontWeight: 600, marginBottom: 14 }}>
            <Shield size={11} /> {rights.clause}
          </div>

          <p style={{ fontSize: 14, color: 'var(--text-3)', lineHeight: 1.65, marginBottom: 20 }}>{rights.explanation}</p>

          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}
            onClick={onStartClaim}
            className="btn btn-primary btn-ripple"
            style={{ width: '100%', height: 48, fontSize: 15, gap: 8, borderRadius: 'var(--radius-md)' }}
          >
            Start compensation claim <ArrowRight size={16} />
          </motion.button>
        </div>
      ) : (
        <div style={{ background: 'var(--bg-2)', border: '1.5px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: 24, boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <AlertCircle size={20} color="var(--muted)" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>No monetary compensation due</div>
              <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.65 }}>{rights.explanation}</p>
              <div style={{ marginTop: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <a href="/flight-result" className="btn btn-secondary btn-sm">Check another flight</a>
                <button onClick={onStartClaim} className="btn btn-ghost btn-sm">Claim baggage / expenses anyway</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  )
}
