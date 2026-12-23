import React from 'react'
import { motion } from 'framer-motion'
import { Plane, Clock, AlertTriangle, CheckCircle, XCircle } from 'lucide-react'
import { formatDelay } from '../lib/rightsEngine.js'

const statusConfig = {
  landed:    { label: 'Landed',    color: '#059669', bg: '#f0fdf4', border: '#bbf7d0', Icon: CheckCircle },
  scheduled: { label: 'Scheduled',   color: '#059669', bg: '#f0fdf4', border: '#bbf7d0', Icon: CheckCircle },
  active:    { label: 'In flight', color: 'var(--blue)', bg: 'var(--bg-4)', border: 'var(--blue-border)', Icon: Plane },
  delayed:   { label: 'Delayed',   color: '#d97706', bg: '#fffbeb', border: '#fde68a', Icon: Clock },
  cancelled: { label: 'Cancelled', color: '#dc2626', bg: '#fef2f2', border: '#fecaca', Icon: XCircle },
  diverted:  { label: 'Diverted',  color: '#7c3aed', bg: '#f5f3ff', border: '#ddd6fe', Icon: AlertTriangle },
}

// Times arrive as local airport time, so show them as written instead of converting
const formatTime = iso => /T(\d{2}:\d{2})/.exec(iso || '')?.[1] || '—'

export default function FlightCard({ flightData }) {
  if (!flightData) return null
  const { flight, airline, departure, arrival, flight_status, delay_minutes } = flightData
  const status = flight_status || (delay_minutes > 0 ? 'delayed' : 'scheduled')
  const cfg    = statusConfig[status] || statusConfig.scheduled
  const delay  = formatDelay(delay_minutes)
  const StatusIcon = cfg.Icon

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
      style={{ background: 'white', border: '1.5px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: 24, position: 'relative', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}
    >
      {/* Blue top accent */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: 'linear-gradient(90deg, var(--blue), #60a5fa)' }} />

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--bg-4)', border: '1.5px solid var(--blue-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Syne', fontSize: 12, fontWeight: 800, color: 'var(--blue)' }}>
            {airline?.iata || '??'}
          </div>
          <div>
            <div style={{ fontFamily: 'Syne', fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{airline?.name || 'Unknown Airline'}</div>
            <div style={{ fontSize: 13, color: 'var(--muted)', fontFamily: 'JetBrains Mono' }}>{flight?.iata || '—'}</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px', borderRadius: 20, background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}`, fontSize: 13, fontWeight: 700 }}>
          <StatusIcon size={13} />
          {flight_status !== 'cancelled' && delay ? `Delayed ${delay}` : cfg.label}
        </div>
      </div>

      {/* Route */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ textAlign: 'center', minWidth: 60 }}>
            <div style={{ fontFamily: 'Syne', fontSize: 30, fontWeight: 800, color: 'var(--text)', lineHeight: 1 }}>{departure?.iata || '—'}</div>
            <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>{(departure?.airport || '').split(' ').slice(0, 2).join(' ')}</div>
          </div>
          <div style={{ flex: 1, position: 'relative', height: 32 }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 1.5, background: 'var(--border-2)' }} />
            <div style={{ position: 'absolute', animation: 'fly 3s ease-in-out infinite alternate', top: '50%', transform: 'translateY(-50%)' }}>
              <Plane size={20} color="var(--blue)" fill="var(--blue)" />
            </div>
          </div>
          <div style={{ textAlign: 'center', minWidth: 60 }}>
            <div style={{ fontFamily: 'Syne', fontSize: 30, fontWeight: 800, color: 'var(--text)', lineHeight: 1 }}>{arrival?.iata || '—'}</div>
            <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>{(arrival?.airport || '').split(' ').slice(0, 2).join(' ')}</div>
          </div>
        </div>

        {/* Times */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14, padding: '12px 16px', background: 'var(--bg-2)', borderRadius: 10 }}>
          <div>
            <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 3, fontWeight: 600 }}>Planned departure</div>
            <div style={{ fontFamily: 'JetBrains Mono', fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{formatTime(departure?.scheduled)}</div>
          </div>
          {delay_minutes > 0 && (
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 11, color: '#d97706', marginBottom: 3, fontWeight: 600 }}>Delay</div>
              <div style={{ fontFamily: 'JetBrains Mono', fontSize: 15, fontWeight: 700, color: '#d97706' }}>+{delay}</div>
            </div>
          )}
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 3, fontWeight: 600 }}>Actual departure</div>
            <div style={{ fontFamily: 'JetBrains Mono', fontSize: 15, fontWeight: 600, color: delay_minutes > 0 ? '#d97706' : 'var(--text)' }}>{formatTime(departure?.actual) || '—'}</div>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
