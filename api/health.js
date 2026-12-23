// GET /api/health
// Runs one tiny query so the Supabase project counts as active and is not
// paused for inactivity. Pinged every few days by .github/workflows/keep-alive.yml.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({ ok: false, db: 'not configured' })
  }

  try {
    const { createClient } = await import('@supabase/supabase-js')
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
    const { error } = await supabase
      .from('flight_search_cache')
      .select('id', { count: 'exact', head: true })
    if (error) throw error
    return res.status(200).json({ ok: true, db: 'up', time: new Date().toISOString() })
  } catch (err) {
    console.error('[ClaimAir] Health check failed:', err.message)
    return res.status(503).json({ ok: false, db: 'down' })
  }
}
