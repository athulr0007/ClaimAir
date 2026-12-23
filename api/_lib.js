// Shared by the API routes. Files starting with "_" are not turned into routes by Vercel.

const hits = new Map()

/**
 * Slows down a single visitor who sends too many requests. Counts are kept in memory,
 * so each running copy of the function has its own: a brake on casual abuse of the free
 * API quotas, not a guarantee.
 */
export function tooMany(req, name, max, windowMs = 60000) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown'
  const key = `${name}:${ip}`
  const now = Date.now()
  const recent = (hits.get(key) || []).filter(t => now - t < windowMs)
  recent.push(now)
  hits.set(key, recent)
  if (hits.size > 5000) hits.clear()
  return recent.length > max
}

/** Browsers send Origin on cross-site calls; only this site's own pages may use the API. */
export function fromAnotherSite(req) {
  const origin = req.headers.origin
  if (!origin) return false
  try { return new URL(origin).host !== req.headers.host } catch { return true }
}
