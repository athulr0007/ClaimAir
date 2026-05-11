import React from 'react'
import { motion } from 'framer-motion'
import { Check } from 'lucide-react'

export default function StepWizard({ steps, currentStep }) {
  const pct = ((currentStep) / steps.length) * 100

  return (
    <div style={{ marginBottom: 32 }}>
      {/* Progress bar */}
      <div style={{
        height: 3, background: 'var(--bg)',
        borderRadius: 999, overflow: 'hidden', marginBottom: 20,
      }}>
        <motion.div
          className="progress-bar-fill"
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.4, ease: 'easeInOut' }}
          style={{ height: '100%', background: 'linear-gradient(90deg, var(--blue), var(--blue-light))', borderRadius: 999 }}
        />
      </div>

      {/* Step labels */}
      <div style={{ display: 'flex', gap: 4 }}>
        {steps.map((step, i) => {
          const done   = i + 1 < currentStep
          const active = i + 1 === currentStep
          return (
            <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <div style={{
                width: 28, height: 28, borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 12, fontWeight: 600,
                background: done ? 'var(--blue)' : active ? 'var(--bg-2)' : 'var(--bg-2)',
                border: done ? 'none' : active ? '2px solid var(--blue)' : '1px solid var(--border)',
                color: done ? 'white' : active ? 'var(--blue-light)' : 'var(--muted)',
                transition: 'all 0.3s',
              }}>
                {done ? <Check size={13} /> : i + 1}
              </div>
              <span style={{
                fontSize: 11, fontWeight: active ? 600 : 400,
                color: active ? 'var(--text)' : done ? 'var(--muted)' : 'var(--muted-2)',
                textAlign: 'center', lineHeight: 1.3,
                display: window.innerWidth < 480 ? 'none' : 'block',
              }}>
                {step}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
