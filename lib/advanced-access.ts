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
  if (!userId) {
    return { status: 'locked', allowed: false, message: '请先登录后查看进阶课权限' }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('sync_advanced_unlock', { p_user_id: userId })

  if (error || !data) {
    console.error('sync_advanced_unlock 失败:', error)
    return {
      status: 'locked',
      allowed: false,
      message: '进阶课权限检查失败，请稍后刷新重试',
    }
  }

  return data as AdvancedAccessResult
}