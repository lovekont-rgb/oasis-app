import { createClient } from '@/lib/supabase/server'
import LibraryClient from './LibraryClient'
import type { PromptCategory, PromptLibraryItem } from './types'
import { Metadata } from 'next'
import Link from 'next/link'

export const instant = false

export const metadata: Metadata = {
  title: '提示词瀑布流库 - OASIS',
  description: '汇集各类型高质量 AIGC 提示词，附带效果图与标签，点击即可复制直接投入实战。涵盖 Midjourney、ChatGPT 等主流模型。',
}

export default async function PromptLibraryPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  let allPrompts: any[] = []
  let page = 0
  const pageSize = 1000
  while (true) {
    const { data } = await supabase
      .from('prompt_library')
      .select('*')
      .order('id', { ascending: false })
      .range(page * pageSize, (page + 1) * pageSize - 1)
    if (!data || data.length === 0) break
    allPrompts = [...allPrompts, ...data]
    if (data.length < pageSize) break
    page++
  }

  const { data: categories } = await supabase.from('prompt_categories').select('*').order('sort_order')
  let interactions: { prompt_id: number, type: string }[] = []
  if (user) {
    const { data } = await supabase.from('prompt_interactions').select('prompt_id, type').eq('user_id', user.id)
    if (data) interactions = data
  }

  return (
    <main className="page-container">
      <div className="ui-badge"><span className="ui-badge-dot"></span>PROMPT LIBRARY</div>
      <h1 className="ui-title"><span className="ui-title-gradient">提示词库</span></h1>
      <p className="ui-subtitle">汇集各类型高质量提示词，附带效果图与标签。点击即可复制，直接投入实战。</p>

      {/* 统一入口：提示词库为主入口，提示词工程作为方法论入口 */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '24px' }}>
        <Link
          href="/prompts"
          style={{
            padding: '8px 16px',
            borderRadius: 100,
            border: '1px solid var(--cyan)',
            color: 'var(--cyan)',
            fontSize: 13,
            textDecoration: 'none',
            fontWeight: 700,
          }}
        >
          📐 提示词工程（公式 / 模板 / 迭代原则）→
        </Link>
        <Link
          href="/community"
          style={{
            padding: '8px 16px',
            borderRadius: 100,
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-secondary)',
            fontSize: 13,
            textDecoration: 'none',
          }}
        >
          🌐 返回社区 →
        </Link>
      </div>

      <LibraryClient
        initialPrompts={(allPrompts || []) as PromptLibraryItem[]}
        categories={(categories || []) as PromptCategory[]}
        interactions={interactions}
        userId={user?.id || null}
      />
    </main>
  )
}