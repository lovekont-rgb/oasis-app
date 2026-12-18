import { createClient } from '@/lib/supabase/server'

export type AdvancedAccessResult = {
  status: 'active' | 'expired' | 'revoked' | 'locked'
  allowed: boolean
  expires_at?: string | null
  unlocked_at?: string | null
  conditions?: any
  message?: string
}

export async function getAdvancedAccess(userId?: string | null): Promise<AdvancedAccessResult> {
  if (!userId) return { status: 'locked', allowed: false, message: '请先登录' }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('sync_advanced_unlock', { p_user_id: userId })
  if (error || !data) {
    return { status: 'locked', allowed: false, message: error?.message || '权限检查失败' }
  }
  return data as AdvancedAccessResult
}