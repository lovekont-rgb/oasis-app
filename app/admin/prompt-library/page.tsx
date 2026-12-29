import { createClient } from '@/lib/supabase/server'
import LibraryAdminClient from './LibraryAdminClient'
import Link from 'next/link'

export const instant = false

export default async function AdminLibraryPage() {
  const supabase = await createClient()
  const [{ data: prompts }, { data: categories }] = await Promise.all([
    supabase.from('prompt_library').select('*, prompt_categories(name)').order('id', { ascending: false }),
    supabase.from('prompt_categories').select('*'),
  ])

  const libraryPrompts = (prompts || []).filter(
    (p: any) => !(Array.isArray(p.tags) && p.tags.includes('旧基础模板'))
  )

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '8px', color: 'var(--text-primary)' }}>瀑布流提示词库管理</h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '32px' }}>
            只管理瀑布流提示词库内容。基础模板已独立到“基础模板管理”模块。
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <Link
            href="/admin/prompts"
            style={{ padding: '10px 24px', border: '1px solid rgba(255,215,0,0.45)', color: '#ffd700', borderRadius: '8px', textDecoration: 'none' }}
          >
            📝 去基础模板管理
          </Link>
          <Link
            href="/admin/prompt-library/categories"
            style={{ padding: '10px 24px', border: '1px solid var(--cyan)', color: 'var(--cyan)', borderRadius: '8px', textDecoration: 'none' }}
          >
            ⚙️ 管理分类目录
          </Link>
        </div>
      </div>

      <LibraryAdminClient initialPrompts={libraryPrompts} categories={categories || []} />
    </div>
  )
}