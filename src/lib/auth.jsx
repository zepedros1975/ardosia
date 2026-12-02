import { createContext, useContext, useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase, configured, setSegment } from './supabase'
import NotConfigured from '../components/NotConfigured'

export const AuthCtx = createContext({ session: null, user: null, profile: null, loading: true })

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(configured)

  useEffect(() => {
    if (!configured) return
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const uid = session?.user?.id
  const acctType = session?.user?.user_metadata?.account_type
  useEffect(() => { if (acctType) setSegment(acctType) }, [acctType])
  useEffect(() => {
    if (!uid) { setProfile(null); return }
    supabase.from('profiles').select('*').eq('id', uid).maybeSingle().then(({ data }) => setProfile(data))
  }, [uid])

  const value = {
    session, user: session?.user ?? null, loading,
    profile,
    name: profile?.full_name || session?.user?.user_metadata?.full_name || session?.user?.email?.split('@')[0] || '',
    async saveName(full_name) {
      await supabase.from('profiles').update({ full_name }).eq('id', uid)
      setProfile((p) => ({ ...(p || {}), full_name }))
    },
  }
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export const useAuth = () => useContext(AuthCtx)

export function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (!configured) return <NotConfigured />
  if (loading) return <div className="center-load">A carregar…</div>
  if (!user) return <Navigate to={`/entrar?next=${encodeURIComponent(loc.pathname)}`} replace />
  return children
}
