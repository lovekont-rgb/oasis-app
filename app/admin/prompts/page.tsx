import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import PromptsClient from './PromptsClient'

export const instant = false

export default async function AdminPromptsPage() {
  const admin = await requireAdmin()
  if (!admin.ok) redirect('/login')

  const supabase = await createClient()

  const { data: templates } = await supabase
    .from('prompt_library')
    .select('id, title, category, model, content, tags, created_at')
    .contains('tags', ['旧基础模板'])
    .order('id', { ascending: false })

  return (
    <div>
      <h1 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '8px', color: 'var(--text-primary)' }}>
        基础模板管理
      </h1>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '32px' }}>
        独立管理“提示词工程 / 基础模板”内容。这里只维护基础模板，不和瀑布流提示词库混在一起。
      </p>

      <PromptsClient initialPrompts={templates || []} />
    </div>
  )
}