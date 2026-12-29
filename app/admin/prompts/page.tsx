import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import { deletePromptAction } from './actions'

export const instant = false

async function PromptsData() {
  const supabase = await createClient()
  const { data: prompts } = await supabase.from('prompts').select('*').order('id', { ascending: false })

  return (
    <div className="ui-card">
      <h3 style={{ fontSize: '1.2rem', marginBottom: '20px' }}>旧基础模板 ({prompts?.length || 0})</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {prompts?.map(prompt => (
          <div key={prompt.id} style={{ padding: '16px', background: 'var(--bg-void)', border: '1px solid var(--border-subtle)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h4 style={{ fontWeight: 'bold' }}>{prompt.title}</h4>
              <span style={{ fontSize: '12px', color: 'var(--text-dim)' }}>{prompt.model} · {prompt.category}</span>
            </div>
            <form action={deletePromptAction}>
              <input type="hidden" name="id" value={prompt.id} />
              <button type="submit" style={{ background: 'transparent', border: '1px solid #ff4444', color: '#ff4444', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px' }}>
                删除
              </button>
            </form>
          </div>
        ))}
        {prompts?.length === 0 && <p style={{ color: 'var(--text-dim)' }}>旧基础模板暂无数据。</p>}
      </div>
    </div>
  )
}

export default async function PromptsAdminPage() {
  const admin = await requireAdmin()
  if (!admin.ok) redirect('/dashboard')

  return (
    <div>
      <div className="ui-badge"><span className="ui-badge-dot"></span>ADMIN PANEL</div>
      <h1 className="ui-title" style={{ fontSize: '2rem' }}>旧基础模板管理</h1>
      <p className="ui-subtitle" style={{ marginBottom: '16px' }}>
        旧基础模板表已停止新增，请统一到“瀑布流提示词库”管理新内容。此页仅保留查看与清理旧数据，迁移完成后再下线。
      </p>

      <div
        style={{
          marginBottom: 28,
          padding: '14px 18px',
          borderRadius: 12,
          border: '1px solid var(--warn)',
          background: 'rgba(255, 196, 0, 0.06)',
          color: 'var(--text-secondary)',
          fontSize: 13,
          lineHeight: 1.7,
        }}
      >
        迁移顺序：先统一前台入口 → 测试库执行迁移 SQL → 确认提示词库数据完整 → 再考虑隐藏本页面。
        <div style={{ marginTop: 10 }}>
          <Link href="/admin/prompt-library" style={{ color: 'var(--cyan)', fontWeight: 700, textDecoration: 'none' }}>
            前往瀑布流提示词库管理 →
          </Link>
        </div>
      </div>

      <Suspense fallback={
        <div className="ui-card" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
          <p style={{ color: 'var(--text-secondary)' }}>正在加载旧数据...</p>
        </div>
      }>
        <PromptsData />
      </Suspense>
    </div>
  )
}