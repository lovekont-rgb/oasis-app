import { createClient } from '@/lib/supabase/server'
import LibraryClient from './LibraryClient'
import type { PromptCategory, PromptLibraryItem } from './types'

export const instant = false

export default async function PromptLibraryPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // 【突破限制】：分页循环拉取所有数据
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

  // 数据库里的 categories 表已经乱了，我们直接传给前端，前端自己生成
  const { data: categories } = await supabase.from('prompt_categories').select('*').order('sort_order')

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
        initialPrompts={(allPrompts || []) as PromptLibraryItem[]}
        categories={(categories || []) as PromptCategory[]}
        interactions={interactions}
        userId={user?.id || null}
      />
    </main>
  )
}