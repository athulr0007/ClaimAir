import { createClient } from '@supabase/supabase-js'
import { resolveUpdates } from './claimUpdates.js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// ─── Auth ───────────────────────────────────────────────
export const signUp = (email, password, fullName) =>
  supabase.auth.signUp({
    email, password,
    options: { data: { full_name: fullName }, emailRedirectTo: `${window.location.origin}/my-claims` },
  })

export const signIn = (email, password) => supabase.auth.signInWithPassword({ email, password })

export const signInWithGoogle = () =>
  supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/my-claims` } })

export const signOut = () => supabase.auth.signOut()

export const resetPassword = email =>
  supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` })

export const updatePassword = password => supabase.auth.updateUser({ password })

export const deleteAccount = async () => {
  const { data: { session } } = await supabase.auth.getSession()
  try {
    const res = await fetch('/api/delete-account', { method: 'POST', headers: { Authorization: `Bearer ${session?.access_token}` } })
    if (res.ok) return { error: null }
    return { error: new Error((await res.json().catch(() => ({}))).error || 'Your account could not be deleted.') }
  } catch {
    return { error: new Error('Could not reach the server. Please try again.') }
  }
}

// ─── Profile ─────────────────────────────────────────────
/** The visitor's profile. Creates it if the sign-up trigger didn't, because claims need one. */
export const loadProfile = async (user) => {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
  if (data || error) return { data, error }
  return supabase.from('profiles')
    .insert({ id: user.id, full_name: user.user_metadata?.full_name || null }).select().single()
}

export const updateProfile = (userId, updates) =>
  supabase.from('profiles')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', userId).select().single()

// ─── Claims ──────────────────────────────────────────────
// The app works with two values the table has no column or allowed value for:
//  - `incident` (the visitor's answers) is stored as JSON in cancellation_reason
//  - UK261 is stored as EU261 with GBP, because the table's law list predates it
export const toRow = ({ incident, ...claim }) => ({
  ...claim,
  ...(incident ? { cancellation_reason: JSON.stringify(incident) } : {}),
  ...('applicable_law' in claim ? { applicable_law: claim.applicable_law === 'UK261' ? 'EU261' : claim.applicable_law || null } : {}),
})

export const fromRow = (row) => {
  let incident = {}
  try { incident = JSON.parse(row.cancellation_reason) || {} } catch { /* older claim without answers */ }
  return {
    ...row,
    incident,
    applicable_law: row.applicable_law === 'EU261' && row.currency === 'GBP' ? 'UK261' : row.applicable_law,
  }
}

const CLAIM_FIELDS = '*, baggage_claims(*), expenses(*), generated_letters(*)'

/** Needs an `id` made in the browser, so sending the same claim twice still saves it once. */
export const createClaim = async (claim) => {
  const { data, error } = await supabase.from('claims').upsert(toRow(claim)).select().single()
  return { data: data && fromRow(data), error }
}

/** `updates` can be a function of the claim as it is saved now. It runs again if the claim changes before the save. */
export const updateClaim = async (id, updates) => {
  const save = row => supabase.from('claims').update({ ...toRow(row), updated_at: new Date().toISOString() }).eq('id', id)
  if (typeof updates !== 'function') {
    const { data, error } = await save(updates).select().single()
    return { data: data && fromRow(data), error }
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data: current, error: readError } = await supabase.from('claims').select('*').eq('id', id).single()
    if (readError) return { data: null, error: readError }
    const { data, error } = await save(resolveUpdates(updates, fromRow(current))).eq('updated_at', current.updated_at).select().maybeSingle()
    if (data || error) return { data: data && fromRow(data), error }
  }
  return { data: null, error: new Error('The claim kept changing while it was being saved') }
}

export const deleteClaim = async (id) => {
  const { data: claim, error: readError } = await getClaimById(id)
  if (readError) return { error: readError } // without the list, its files would be left behind
  const photos = (claim?.baggage_claims || []).flatMap(b => b.photo_urls || [])
  const documents = (claim?.incident?.documents || []).map(d => d.path)
  const { error } = await supabase.from('claims').delete().eq('id', id)
  if (!error && photos.length) await deletePhotos(photos)
  if (!error && documents.length) await deleteDocuments(documents)
  return { error }
}

export const getClaims = async (userId) => {
  const { data, error } = await supabase.from('claims').select(CLAIM_FIELDS)
    .eq('user_id', userId).order('created_at', { ascending: false })
  return { data: data?.map(fromRow), error }
}

export const getClaimById = async (id) => {
  const { data, error } = await supabase.from('claims').select(CLAIM_FIELDS).eq('id', id).maybeSingle()
  return { data: data && fromRow(data), error }
}

/** Adds the new rows first and removes the old ones after, so a dropped connection loses nothing. */
const replaceRows = async (table, claimId, rows) => {
  const { data: old, error: readError } = await supabase.from(table).select('id').eq('claim_id', claimId)
  if (readError) return readError
  if (rows.length) {
    const { error } = await supabase.from(table).insert(rows.map(row => ({ ...row, claim_id: claimId })))
    if (error) return error
  }
  if (!old.length) return null
  return (await supabase.from(table).delete().in('id', old.map(row => row.id))).error
}

/** Replaces the saved expenses and baggage details of a claim with these. */
export const saveClaimDetails = async (claimId, { expenses, baggage }) => {
  const errors = await Promise.all([
    replaceRows('expenses', claimId, expenses),
    baggage && replaceRows('baggage_claims', claimId, [baggage]),
  ])
  return { error: errors.find(Boolean) || null }
}

// ─── Letters ─────────────────────────────────────────────
/** Like createClaim, needs an `id` so a repeat doesn't save it twice. */
export const saveLetter = letter => supabase.from('generated_letters').upsert(letter).select().single()

export const updateLetter = (id, updates) =>
  supabase.from('generated_letters').update(updates).eq('id', id).select().single()

// ─── Baggage photos (private bucket) ─────────────────────
export const PHOTOS = 'baggage-photos'

/** Uploads one photo and returns its storage path, which is what the claim keeps. */
export const uploadBaggagePhoto = async (userId, claimId, file) => {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = `${userId}/${claimId}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(PHOTOS).upload(path, file)
  return { path: error ? null : path, error }
}

export const photoLinks = async (paths) => {
  const { data } = await supabase.storage.from(PHOTOS).createSignedUrls(paths, 3600)
  return (data || []).map(x => x.signedUrl).filter(Boolean)
}

export const deletePhotos = paths => supabase.storage.from(PHOTOS).remove(paths)

// ─── Tickets and receipts for the claim pack (private bucket) ───
export const DOCUMENTS = 'receipts'

export const uploadDocument = async (userId, claimId, file) => {
  const path = `${userId}/${claimId}/${crypto.randomUUID()}.${file.type === 'application/pdf' ? 'pdf' : 'jpg'}`
  const { error } = await supabase.storage.from(DOCUMENTS).upload(path, file, { contentType: file.type })
  return { path: error ? null : path, error }
}

export const deleteDocuments = paths => supabase.storage.from(DOCUMENTS).remove(paths)

export const downloadFile = async (bucket, path) => {
  const { data, error } = await supabase.storage.from(bucket).download(path)
  if (error) throw error
  return data
}
