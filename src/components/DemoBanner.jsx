import React from 'react'
import { Link } from 'react-router-dom'

export default function DemoBanner() {
  return (
    <div className="note note-amber" role="note" style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <span><strong>Demo with sample data.</strong> Try anything: nothing is sent, and a reload resets it.</span>
      <Link to="/flight-result" className="btn btn-secondary btn-sm">Check my own flight</Link>
    </div>
  )
}
