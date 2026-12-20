import { isOwnerEmail } from '@/lib/auth/constants'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

// 👈 注意：函数名从 middleware 改为了 proxy
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request: { headers: request.headers } })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()
  const path = request.nextUrl.pathname

  // 1. 如果用户已登录，检查封禁状态
  if (user) {
    const { data: profile } = await supabase.from('profiles').select('role, is_banned').eq('id', user.id).single()
    
    // 🚨 核心防线：如果被封禁，强制登出并踢回登录页
    if (profile?.is_banned) {
      await supabase.auth.signOut()
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('error', 'banned') 
      return NextResponse.redirect(url)
    }

    // 2. 后台权限拦截
    if (path.startsWith('/admin')) {
      if (path === '/admin/login') return response;

      const isSuperAdmin = isOwnerEmail(user.email)
      const isAdmin = profile?.role === 'admin'

      // 既不是超管也不是普管，踢回专属登录页
      if (!isSuperAdmin && !isAdmin) {
        const url = request.nextUrl.clone()
        url.pathname = '/admin/login'
        return NextResponse.redirect(url)
      }
    }
  } else {
    // 3. 未登录用户拦截
    if (path.startsWith('/learn') || path.startsWith('/dashboard') || path.startsWith('/admin')) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }
  }

  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}