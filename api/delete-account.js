import { createClient } from '@supabase/supabase-js'
import { fromAnotherSite } from './_lib.js'

const BUCKETS = ['baggage-photos', 'receipts']

async function removeFiles(admin, bucket, folder) {
  const { data, error } = await admin.storage.from(bucket).list(folder, { limit: 1000 })
  if (error) throw error
  const files = data.filter(item => item.id).map(item => `${folder}/${item.name}`)
  if (files.length) {
    const { error: removeError } = await admin.storage.from(bucket).remove(files)
    if (removeError) throw removeError
  }
  for (const item of data.filter(x => !x.id)) await removeFiles(admin, bucket, `${folder}/${item.name}`)
}

// POST with the signed-in visitor's access token. Deletes that account, its files and,
// through the foreign keys, its profile, claims, expenses, baggage details and letters.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  if (fromAnotherSite(req)) return res.status(403).json({ error: 'Not allowed' })

  const token = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1]
  if (!token) return res.status(401).json({ error: 'Please sign in again' })

  try {
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
    const { data, error } = await admin.auth.getUser(token)
    if (error || !data?.user) return res.status(401).json({ error: 'Please sign in again' })

    for (const bucket of BUCKETS) await removeFiles(admin, bucket, data.user.id)
    const { error: deleteError } = await admin.auth.admin.deleteUser(data.user.id)
    if (deleteError) throw deleteError
    return res.status(200).json({ ok: true })
  } catch (e) {
    console.error('[ClaimAir] Account deletion failed:', e.message)
    return res.status(500).json({ error: 'Your account could not be deleted. Please try again.' })
  }
}
