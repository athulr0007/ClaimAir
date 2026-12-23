// Claims of visitors who haven't signed in, kept in this browser only.
import { resolveUpdates } from './claimUpdates.js'

const KEY = 'claimair_claims'

const read = () => {
  try {
    const claims = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(claims) ? claims : []
  } catch { return [] }
}
const write = claims => localStorage.setItem(KEY, JSON.stringify(claims))

export const localClaims = {
  all: read,
  get: id => read().find(c => c.id === id) || null,
  add(claim) {
    const now = new Date().toISOString()
    const saved = { baggage_claims: [], expenses: [], generated_letters: [], id: crypto.randomUUID(), ...claim, created_at: now, updated_at: now }
    write([saved, ...read()])
    return saved
  },
  update(id, updates) {
    write(read().map(c => (c.id === id ? { ...c, ...resolveUpdates(updates, c), updated_at: new Date().toISOString() } : c)))
    return localClaims.get(id)
  },
  remove: id => write(read().filter(c => c.id !== id)),
  clear: () => localStorage.removeItem(KEY),
}
