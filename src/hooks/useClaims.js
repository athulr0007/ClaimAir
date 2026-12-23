import { useState, useEffect, useCallback } from 'react'
import { supabase, getClaims, createClaim, updateClaim, deleteClaim, saveClaimDetails, saveLetter } from '../lib/supabase.js'
import { localClaims } from '../lib/localClaims.js'
import { demoClaims } from '../lib/demoClaims.js'

const pick = (row, fields) => Object.fromEntries(fields.filter(f => row[f] !== undefined).map(f => [f, row[f]]))
const CLAIM_FIELDS = [
  'flight_number', 'flight_date', 'origin_iata', 'destination_iata', 'airline_name', 'airline_iata', 'claim_type',
  'delay_minutes', 'applicable_law', 'compensation_amount', 'currency', 'pnr', 'passenger_name', 'passenger_email',
  'passenger_phone', 'status', 'out_of_pocket_total', 'notes', 'submitted_at', 'airline_response_date', 'incident',
]
const EXPENSE_FIELDS = ['category', 'description', 'amount', 'currency']
const BAGGAGE_FIELDS = ['bag_description', 'bag_color', 'bag_brand', 'damage_type', 'pir_filed', 'pir_reference', 'estimated_value', 'items_damaged']
const LETTER_FIELDS = ['id', 'letter_text', 'letter_type', 'version', 'generated_at', 'sent_at']

/** The visitor's claims: from their account when signed in, otherwise from this browser. `demo` shows samples instead. */
export const useClaims = (user, authLoading = false, demo = false) => {
  const [claims,  setClaims]  = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)
  const [onDevice, setOnDevice] = useState(() => localClaims.all().length)
  const userId = demo ? null : user?.id
  const device = demo ? demoClaims : localClaims

  const fetchClaims = useCallback(async () => {
    if (authLoading && !demo) return
    if (!userId) {
      setClaims(device.all())
      setError(null)
      setLoading(false)
      return
    }
    const { data, error: failed } = await getClaims(userId)
    if (failed) setError('Your claims could not be loaded. Check your connection and try again.')
    else { setClaims(data); setError(null) }
    setLoading(false)
  }, [userId, authLoading, demo, device])

  useEffect(() => { setLoading(true); fetchClaims() }, [fetchClaims])

  // Show changes made in another tab or on another device
  useEffect(() => {
    if (!userId) return
    const channel = supabase
      .channel(`claims:${userId}:${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'claims', filter: `user_id=eq.${userId}` }, () => fetchClaims())
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [userId, fetchClaims])

  const editClaim = async (id, updates) => {
    if (!userId) {
      device.update(id, updates)
      setClaims(device.all())
      return { error: null }
    }
    const { error: failed } = await updateClaim(id, updates)
    if (!failed) await fetchClaims()
    return { error: failed }
  }

  const removeClaim = async (id) => {
    if (!userId) {
      device.remove(id)
      setClaims(device.all())
      return { error: null }
    }
    const { error: failed } = await deleteClaim(id)
    if (!failed) await fetchClaims()
    return { error: failed }
  }

  /** Copies the claims saved in this browser to the account, removing each once it is safe. */
  const importLocalClaims = async () => {
    let failed = 0
    for (const claim of localClaims.all()) {
      const { data, error: createError } = await createClaim({ ...pick(claim, CLAIM_FIELDS), id: claim.id, user_id: userId })
      if (createError) { failed++; continue }
      const bag = claim.baggage_claims?.[0]
      const details = await saveClaimDetails(data.id, {
        expenses: (claim.expenses || []).map(e => pick(e, EXPENSE_FIELDS)),
        baggage: bag ? pick(bag, BAGGAGE_FIELDS) : null,
      })
      let letterError = null
      for (const letter of claim.generated_letters || []) {
        letterError = (await saveLetter({ ...pick(letter, LETTER_FIELDS), claim_id: data.id })).error || letterError
      }
      if (details.error || letterError) {
        await deleteClaim(data.id) // don't leave half a claim; the copy in this browser stays
        failed++
      } else localClaims.remove(claim.id)
    }
    setOnDevice(localClaims.all().length)
    await fetchClaims()
    return { failed }
  }

  return { claims, loading, error, onDevice, refetch: fetchClaims, updateClaim: editClaim, deleteClaim: removeClaim, importLocalClaims }
}
