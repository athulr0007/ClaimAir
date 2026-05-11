import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase, getClaims, createClaim, updateClaim, deleteClaim } from '../lib/supabase.js'

const STORAGE_KEY = 'claimair_claims'

// localStorage helpers (fallback when no Supabase)
const lsGet  = () => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') } catch { return [] } }
const lsSet  = (v) => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(v)) } catch {} }
const lsDel  = (id) => { lsSet(lsGet().filter(c => c.id !== id)) }
const lsAdd  = (c)  => { const all = lsGet(); lsSet([c, ...all]) }
const lsUpd  = (id, u) => { lsSet(lsGet().map(c => c.id === id ? { ...c, ...u, updated_at: new Date().toISOString() } : c)) }

const hasSupabase = () =>
  typeof import.meta?.env?.VITE_SUPABASE_URL === 'string' &&
  import.meta.env.VITE_SUPABASE_URL.startsWith('http')

export const useClaims = (user) => {
  const [claims,  setClaims]  = useState([])
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState(null)
  const channelRef = useRef(null)

  const fetchClaims = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      if (user && hasSupabase()) {
        const { data, error: err } = await getClaims(user.id)
        if (err) throw err
        setClaims(data || [])
      } else {
        setClaims(lsGet())
      }
    } catch (e) {
      setError(e.message)
      setClaims(lsGet()) // fallback
    } finally {
      setLoading(false)
    }
  }, [user])

  // Initial fetch
  useEffect(() => { fetchClaims() }, [fetchClaims])

  // Real-time subscription
  useEffect(() => {
    if (!user || !hasSupabase()) return
    channelRef.current = supabase
      .channel(`claims:${user.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'claims',
        filter: `user_id=eq.${user.id}`,
      }, () => { fetchClaims() })
      .subscribe()

    return () => {
      if (channelRef.current) supabase.removeChannel(channelRef.current)
    }
  }, [user, fetchClaims])

  const addClaim = useCallback(async (claimData) => {
    try {
      if (user && hasSupabase()) {
        const { data, error: err } = await createClaim({ ...claimData, user_id: user.id })
        if (err) throw err
        await fetchClaims()
        return { data, error: null }
      } else {
        const newClaim = {
          ...claimData,
          id: crypto.randomUUID(),
          user_id: user?.id || 'local',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          baggage_claims: [],
          expenses: [],
          generated_letters: [],
        }
        lsAdd(newClaim)
        setClaims(lsGet())
        return { data: newClaim, error: null }
      }
    } catch (e) {
      return { data: null, error: e }
    }
  }, [user, fetchClaims])

  const editClaim = useCallback(async (id, updates) => {
    try {
      if (user && hasSupabase()) {
        const { data, error: err } = await updateClaim(id, updates)
        if (err) throw err
        await fetchClaims()
        return { data, error: null }
      } else {
        lsUpd(id, updates)
        setClaims(lsGet())
        return { data: { id, ...updates }, error: null }
      }
    } catch (e) {
      return { data: null, error: e }
    }
  }, [user, fetchClaims])

  const removeClaim = useCallback(async (id) => {
    try {
      if (user && hasSupabase()) {
        const { error: err } = await deleteClaim(id)
        if (err) throw err
        await fetchClaims()
        return { error: null }
      } else {
        lsDel(id)
        setClaims(lsGet())
        return { error: null }
      }
    } catch (e) {
      return { error: e }
    }
  }, [user, fetchClaims])

  return { claims, loading, error, refetch: fetchClaims, createClaim: addClaim, updateClaim: editClaim, deleteClaim: removeClaim }
}
