import { createServerClient } from '@supabase/ssr'
import { User } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(
  request: NextRequest,
  options?: { checkProjectAccess?: boolean }
): Promise<{
  supabaseResponse: NextResponse
  user: User | null
  hasProjectAccess: boolean
}> {
  let supabaseResponse = NextResponse.next({
    request,
  })
  // With Fluid compute, don't put this client in a global environment
  // variable. Always create a new one on each request.
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_OR_ANON_KEY)!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  let hasProjectAccess = false
  if (user && options?.checkProjectAccess) {
    const { data: roleRow } = await supabase
      .schema('db_kanggotan2')
      .from('user_roles')
      .select('is_active')
      .eq('user_id', user.id)
      .maybeSingle()

    hasProjectAccess = Boolean(roleRow?.is_active)
  }

  return { supabaseResponse, user, hasProjectAccess }
}
