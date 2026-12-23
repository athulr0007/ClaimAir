import React from 'react'
import { motion } from 'framer-motion'
import { Shield, ArrowRight, AlertCircle, ExternalLink } from 'lucide-react'

function List({ title, items }) {
  if (!items?.length) return null
  return (
    <div style={{ marginTop: 16 }}>
      <h3 style={{ fontSize: 14, marginBottom: 6 }}>{title}</h3>
      <ul style={{ paddingLeft: 18, fontSize: 14, color: 'var(--text-3)', lineHeight: 1.65 }}>
        {items.map(item => <li key={item}>{item}</li>)}
      </ul>
    </div>
  )
}

/* What the passenger can ask for, and why */
export default function RightsCalculator({ rights, onStartClaim }) {
  if (!rights) return null
  const { eligible } = rights
  const Icon = eligible ? Shield : AlertCircle

  return (
    <motion.section aria-label="Your rights" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
      style={{
        background: eligible ? 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)' : 'white',
        border: `1.5px solid ${eligible ? 'var(--blue-border)' : 'var(--border)'}`, borderRadius: 'var(--radius-lg)', padding: 24,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
        <Icon size={24} color={eligible ? 'var(--blue)' : 'var(--muted)'} style={{ flexShrink: 0, marginTop: 4 }} />
        <div>
          {eligible && <div style={{ fontSize: 13, color: 'var(--text-3)', fontWeight: 500 }}>You may be able to claim</div>}
          <h2 style={{ fontSize: 'clamp(22px, 5vw, 30px)', color: eligible ? 'var(--blue-dark)' : 'var(--text)' }}>
            {eligible ? rights.amountDisplay : 'No cash payment due'}
          </h2>
        </div>
      </div>

      <p style={{ fontSize: 14, color: 'var(--text-3)', lineHeight: 1.65, marginTop: 14 }}>{rights.explanation}</p>
      <List title="What the airline owes you" items={rights.entitlements} />
      <List title="This applies if" items={rights.conditions} />

      {rights.clause && (
        <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 16 }}>
          Rule: {rights.clause}.{' '}
          {rights.source && <a href={rights.source} target="_blank" rel="noreferrer" style={{ color: 'var(--blue)', fontWeight: 600 }}>Read the source <ExternalLink size={11} /></a>}
        </p>
      )}

      {rights.law && (
        <button onClick={onStartClaim} className={`btn ${eligible ? 'btn-primary' : 'btn-secondary'}`} style={{ width: '100%', minHeight: 48, marginTop: 18, whiteSpace: 'normal' }}>
          {eligible ? 'Start my claim' : 'Claim costs I paid'} <ArrowRight size={16} />
        </button>
      )}
    </motion.section>
  )
}
