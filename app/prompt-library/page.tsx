import { createClient } from '@/lib/supabase/server'
import LibraryClient from './LibraryClient'
import type { PromptCategory, PromptLibraryItem } from './types'

export const instant = false

export default async function PromptLibraryPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const [{ data: prompts }, { data: categories }] = await Promise.all([
    // 【关键修复】：强制拉取 9999 条数据，打破 Supabase 默认的 1000 条限制！
    supabase.from('prompt_library').select('*').order('id', { ascending: false }).range(0, 9999),
    supabase.from('prompt_categories').select('*').order('sort_order'),
  ])

  let interactions: { prompt_id: number, type: string }[] = []
  if (user) {
    const { data } = await supabase.from('prompt_interactions').select('prompt_id, type').eq('user_id', user.id)
    if (data) interactions = data
  }

  return (
    <main className="page-container">
      <div className="ui-badge"><span className="ui-badge-dot"></span>PROMPT LIBRARY</div>
      <h1 className="ui-title">
        <span className="ui-title-gradient">提示词库</span>
      </h1>
      <p className="ui-subtitle">汇集各类型高质量提示词，附带效果图与标签。点击即可复制，直接投入实战。</p>
      <LibraryClient
        initialPrompts={(prompts || []) as PromptLibraryItem[]}
        categories={(categories || []) as PromptCategory[]}
        interactions={interactions}
        userId={user?.id || null}
      />
    </main>
  )
}