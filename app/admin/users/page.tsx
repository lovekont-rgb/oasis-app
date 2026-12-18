import { createClient } from '@/lib/supabase/server'
import UsersClient from './UsersClient'

export const instant = false

export default async function AdminUsersPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  const { data: users } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
  const { data: unlocks } = await supabase
    .from('advanced_unlocks')
    .select('user_id, status, expires_at, unlocked_at, source, reason')

  const unlockMap: Record<string, any> = {}
  for (const u of unlocks || []) {
    unlockMap[u.user_id] = u
  }

  const mergedUsers = (users || []).map((u: any) => ({
    ...u,
    advanced_unlock: unlockMap[u.id] || null,
  }))

  return (
    <div>
      <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8, color: 'var(--text-primary)' }}>用户权限管理</h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
        管理用户角色、禁言/封禁，以及手动开通/撤销进阶课权限。
      </p>
      <UsersClient
        initialUsers={mergedUsers}
        currentAdminEmail={user?.email || ''}
      />
    </div>
  )
}