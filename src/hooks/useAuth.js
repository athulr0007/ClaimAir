import { useState, useEffect, useCallback } from 'react'
import { supabase, loadProfile, signIn, signUp, signInWithGoogle, signOut } from '../lib/supabase.js'

export const useAuth = () => {
  const [user,    setUser]    = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [profileFailed, setProfileFailed] = useState(false)

  const userId = user?.id

  useEffect(() => {
    // Supabase holds a lock while this callback runs, and every query waits for that
    // lock. Calling Supabase in here would hang the app, so only set state.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user ?? null
      // Keep the same object on token refresh so pages don't reload their data
      setUser(prev => (prev && next && prev.id === next.id && prev.updated_at === next.updated_at ? prev : next))
      setLoading(false)
    })
    return () => subscription.unsubscribe()
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!userId) return
    setProfileFailed(false)
    const { data } = await loadProfile(user)
    if (data) setProfile(data)
    else setProfileFailed(true)
  }, [userId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setProfile(null)
    refreshProfile()
  }, [refreshProfile])

  const handleSignOut = async () => {
    await signOut()
    setUser(null)
  }

  return { user, profile, profileFailed, loading, signIn, signUp, signInWithGoogle, signOut: handleSignOut, refreshProfile }
}
