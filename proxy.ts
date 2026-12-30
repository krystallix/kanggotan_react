import { type NextRequest, NextResponse } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

const PROTECTED_ROUTES = ['/dashboard']
const AUTH_ROUTES = ['/login', '/signup']

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  const isProtectedRoute = PROTECTED_ROUTES.some((route) =>
    pathname.startsWith(route)
  )
  const isAuthRoute = AUTH_ROUTES.some((route) =>
    pathname.startsWith(route)
  )

  const hasAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.includes('auth-token'))

  // Hindari roundtrip ke Supabase Auth untuk pengunjung anonim di halaman publik
  if (!isProtectedRoute && !isAuthRoute && !hasAuthCookie) {
    return NextResponse.next()
  }

  const { supabaseResponse, user, hasProjectAccess } = await updateSession(
    request,
    { checkProjectAccess: isProtectedRoute || isAuthRoute }
  )

  if (isProtectedRoute && (!user || !hasProjectAccess)) {
    const redirectUrl = new URL('/login', request.url)
    redirectUrl.searchParams.set('redirectTo', pathname)
    if (user && !hasProjectAccess) {
      redirectUrl.searchParams.set('error', 'unauthorized')
    }
    return NextResponse.redirect(redirectUrl)
  }

  if (isAuthRoute && user && hasProjectAccess) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)',
  ],
}
