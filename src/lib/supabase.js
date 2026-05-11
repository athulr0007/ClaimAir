import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// ─── Auth ───────────────────────────────────────────────
export const signUp = async (email, password, fullName) => {
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { full_name: fullName } }
  })
  return { data, error }
}

export const signIn = async (email, password) => {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  return { data, error }
}

export const signInWithGoogle = async () => {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/my-claims` }
  })
  return { data, error }
}

export const signOut = async () => {
  const { error } = await supabase.auth.signOut()
  return { error }
}

export const getUser = async () => {
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export const resetPassword = async (email) => {
  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`
  })
  return { data, error }
}

// ─── Profile ─────────────────────────────────────────────
export const getProfile = async (userId) => {
  const { data, error } = await supabase
    .from('profiles').select('*').eq('id', userId).single()
  return { data, error }
}

export const updateProfile = async (userId, updates) => {
  const { data, error } = await supabase
    .from('profiles')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', userId).select().single()
  return { data, error }
}

// ─── Claims ──────────────────────────────────────────────
export const createClaim = async (claimData) => {
  const { data, error } = await supabase
    .from('claims').insert(claimData).select().single()
  return { data, error }
}

export const updateClaim = async (id, updates) => {
  const { data, error } = await supabase
    .from('claims')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id).select().single()
  return { data, error }
}

export const deleteClaim = async (id) => {
  const { error } = await supabase.from('claims').delete().eq('id', id)
  return { error }
}

export const getClaims = async (userId) => {
  const { data, error } = await supabase
    .from('claims')
    .select('*, baggage_claims(*), expenses(*), generated_letters(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  return { data, error }
}

export const getClaimById = async (id) => {
  const { data, error } = await supabase
    .from('claims')
    .select('*, baggage_claims(*), expenses(*), generated_letters(*)')
    .eq('id', id).single()
  return { data, error }
}

// ─── Baggage ─────────────────────────────────────────────
export const createBaggageClaim = async (baggageData) => {
  const { data, error } = await supabase
    .from('baggage_claims').insert(baggageData).select().single()
  return { data, error }
}

export const updateBaggageClaim = async (claimId, updates) => {
  const { data, error } = await supabase
    .from('baggage_claims').update(updates)
    .eq('claim_id', claimId).select().single()
  return { data, error }
}

// ─── Expenses ────────────────────────────────────────────
export const addExpense = async (expense) => {
  const { data, error } = await supabase
    .from('expenses').insert(expense).select().single()
  return { data, error }
}

export const deleteExpense = async (id) => {
  const { error } = await supabase.from('expenses').delete().eq('id', id)
  return { error }
}

export const getExpensesByClaimId = async (claimId) => {
  const { data, error } = await supabase
    .from('expenses').select('*').eq('claim_id', claimId)
  return { data, error }
}

// ─── Letters ─────────────────────────────────────────────
export const saveLetter = async (letter) => {
  const { data, error } = await supabase
    .from('generated_letters').insert(letter).select().single()
  return { data, error }
}

export const getLettersByClaimId = async (claimId) => {
  const { data, error } = await supabase
    .from('generated_letters').select('*').eq('claim_id', claimId)
    .order('generated_at', { ascending: false })
  return { data, error }
}

export const updateLetter = async (id, updates) => {
  const { data, error } = await supabase
    .from('generated_letters').update(updates).eq('id', id).select().single()
  return { data, error }
}

// ─── Storage ─────────────────────────────────────────────
export const uploadBaggagePhoto = async (userId, claimId, file) => {
  const ext = file.name.split('.').pop()
  const path = `${userId}/${claimId}/${Date.now()}.${ext}`
  const { error } = await supabase.storage
    .from('baggage-photos').upload(path, file)
  if (error) return { url: null, error }
  const { data: { publicUrl } } = supabase.storage
    .from('baggage-photos').getPublicUrl(path)
  return { url: publicUrl, error: null }
}

export const uploadReceipt = async (userId, expenseId, file) => {
  const ext = file.name.split('.').pop()
  const path = `${userId}/${expenseId}/${Date.now()}.${ext}`
  const { error } = await supabase.storage
    .from('receipts').upload(path, file)
  if (error) return { url: null, error }
  const { data: { publicUrl } } = supabase.storage
    .from('receipts').getPublicUrl(path)
  return { url: publicUrl, error: null }
}

export const deleteFile = async (bucket, path) => {
  const { error } = await supabase.storage.from(bucket).remove([path])
  return { error }
}

// ─── Notifications ───────────────────────────────────────
export const getNotifications = async (userId) => {
  const { data, error } = await supabase
    .from('notifications').select('*').eq('user_id', userId)
    .order('created_at', { ascending: false }).limit(20)
  return { data, error }
}

export const markNotificationRead = async (id) => {
  const { error } = await supabase
    .from('notifications').update({ read: true }).eq('id', id)
  return { error }
}

export const markAllNotificationsRead = async (userId) => {
  const { error } = await supabase
    .from('notifications').update({ read: true })
    .eq('user_id', userId).eq('read', false)
  return { error }
}
