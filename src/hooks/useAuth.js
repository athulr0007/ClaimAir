import { useState, useEffect, useCallback } from 'react'
import { supabase, getProfile, signIn, signUp, signInWithGoogle, signOut } from '../lib/supabase.js'

export const useAuth = () => {
  const [user,    setUser]    = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetchProfile = useCallback(async (userId) => {
    if (!userId) return
    const { data } = await getProfile(userId)
    if (data) setProfile(data)
  }, [])

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) fetchProfile(session.user.id)
      setLoading(false)
    })

    // Listen for changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setUser(session?.user ?? null)
        if (session?.user) {
          await fetchProfile(session.user.id)
        } else {
          setProfile(null)
        }
        setLoading(false)
      }
    )

    return () => subscription.unsubscribe()
  }, [fetchProfile])

  const handleSignIn = async (email, password) => {
    setLoading(true)
    const result = await signIn(email, password)
    setLoading(false)
    return result
  }

  const handleSignUp = async (email, password, fullName) => {
    setLoading(true)
    const result = await signUp(email, password, fullName)
    setLoading(false)
    return result
  }

  const handleSignInWithGoogle = async () => {
    return await signInWithGoogle()
  }

  const handleSignOut = async () => {
    await signOut()
    setUser(null)
    setProfile(null)
  }

  const refreshProfile = () => {
    if (user?.id) fetchProfile(user.id)
  }

  return {
    user,
    profile,
    loading,
    signIn:           handleSignIn,
    signUp:           handleSignUp,
    signInWithGoogle: handleSignInWithGoogle,
    signOut:          handleSignOut,
    refreshProfile,
  }
}
