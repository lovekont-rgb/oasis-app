import { createClient } from '@/lib/supabase/server'
import { isOwnerEmail } from '@/lib/auth/constants'

export type AdminGuardResult =
  | { ok: true; userId: string; email: string; isOwner: boolean }
  | { ok: false; error: string }

export async function requireAdmin(): Promise<AdminGuardResult> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, error: '未登录：请先登录管理员账号' }
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  const isOwner = isOwnerEmail(user.email)
  const isAdmin = profile?.role === 'admin'

  if (!isOwner && !isAdmin) {
    return { ok: false, error: '无权限：只有管理员可以执行这个操作' }
  }

  return { ok: true, userId: user.id, email: user.email || '', isOwner }
}