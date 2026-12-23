'use client'

import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { User } from '@supabase/supabase-js'

export type KanggotanRole =
  | 'superadmin'
  | 'admin'
  | 'panitia_haul'
  | 'panitia_kegiatan'
  | 'editor'

interface AuthContextType {
  user: User | null
  role: KanggotanRole | null
  fullName: string | null
  isSuperAdmin: boolean
  isLoading: boolean
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  role: null,
  fullName: null,
  isSuperAdmin: false,
  isLoading: false,
})

export const useAuth = () => useContext(AuthContext)

export function AuthProvider({
  children,
  User: initialUser = null,
}: {
  children: React.ReactNode
  User?: User | null
}) {
  const [user, setUser] = useState<User | null>(initialUser)
  const [role, setRole] = useState<KanggotanRole | null>(null)
  const [fullName, setFullName] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(initialUser === null)

  const supabase = useMemo(() => createClient(), [])

  useEffect(() => {
    let active = true

    const loadRole = async (authUser: User | null) => {
      if (!authUser) {
        if (active) {
          setRole(null)
          setFullName(null)
        }
        return
      }

      const { data } = await supabase
        .schema('db_kanggotan2')
        .from('user_roles')
        .select('role, full_name, is_active')
        .eq('user_id', authUser.id)
        .maybeSingle()

      if (!active) return

      if (data && data.is_active) {
        setRole(data.role as KanggotanRole)
        setFullName(data.full_name || (authUser.user_metadata?.full_name as string | undefined) || null)
      } else {
        setRole(null)
        setFullName((authUser.user_metadata?.full_name as string | undefined) || null)
      }
    }

    supabase.auth.getUser().then(async ({ data: { user: authUser } }) => {
      if (!active) return
      setUser(authUser ?? null)
      await loadRole(authUser ?? null)
      if (active) setIsLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!active) return
      const nextUser = session?.user ?? null
      setUser(nextUser)
      await loadRole(nextUser)
      if (active) setIsLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [supabase])

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        fullName,
        isSuperAdmin: role === 'superadmin',
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
