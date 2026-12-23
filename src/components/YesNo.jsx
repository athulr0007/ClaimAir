import React from 'react'

/* Yes / No choice. `value` is true, false or null (not answered). */
export default function YesNo({ label, value, onChange }) {
  return (
    <div role="group" aria-label={label}>
      <div className="form-label">{label}</div>
      <div style={{ display: 'flex', gap: 8 }}>
        {[['Yes', true], ['No', false]].map(([text, option]) => {
          const on = value === option
          return (
            <button key={text} type="button" aria-pressed={on} onClick={() => onChange(option)}
              style={{
                flex: 1, height: 46, borderRadius: 'var(--radius-md)', fontSize: 14, fontWeight: 600, transition: 'all 0.2s',
                background: on ? 'var(--blue)' : 'white', color: on ? 'white' : 'var(--text)',
                border: `1.5px solid ${on ? 'var(--blue)' : 'var(--border-2)'}`,
              }}
            >{text}</button>
          )
        })}
      </div>
    </div>
  )
}
