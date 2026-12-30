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

const PAGE_SIZE = 24

function normalizeCat(raw?: string) {
  const value = String(raw || '').trim()
  return value || 'featured'
}

export default async function PromptLibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ cat?: string; page?: string }>
}) {
  const sp = await searchParams
  const activeCat = normalizeCat(sp.cat)
  const rawPage = Number(sp.page || '1')
  const requestedPage = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // 1. 轻量拉取分类树字段（只取 tags/category），不再把全表正文和图片塞给客户端
  let metaRows: { tags?: string[] | null; category?: string | null }[] = []
  let metaPage = 0
  const metaBatchSize = 1000

  while (true) {
    const { data } = await supabase
      .from('prompt_library')
      .select('tags, category')
      .range(metaPage * metaBatchSize, (metaPage + 1) * metaBatchSize - 1)

    if (!data || data.length === 0) break
    metaRows = [...metaRows, ...data]
    if (data.length < metaBatchSize) break
    metaPage++
  }

  const treeMap: Record<string, Set<string>> = {}
  metaRows.forEach((p) => {
    const parent = p.tags?.[0]?.trim() || '未分类'
    const child = p.category?.trim() || parent
    if (!treeMap[parent]) treeMap[parent] = new Set()
    treeMap[parent].add(child)
  })

  const tree: Record<string, string[]> = {}
  Object.entries(treeMap).forEach(([parent, children]) => {
    tree[parent] = Array.from(children)
  })

  // 2. 当前分类的提示词总数
  const buildBaseQuery = () => {
    let query = supabase
      .from('prompt_library')
      .select('*', { count: 'exact' })

    if (activeCat === 'featured') {
      query = query.gt('likes', 3000)
    } else if (activeCat !== 'all') {
      const escaped = JSON.stringify(activeCat)
      query = query.or(`category.eq.${escaped},tags.cs.{${escaped}}`)
    }

    return query
  }

  const { count: totalCountRaw } = await buildBaseQuery()
    .order('id', { ascending: false })
    .range(0, 0)

  const totalCount = totalCountRaw || 0
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))
  const page = Math.min(requestedPage, totalPages)
  const from = (page - 1) * PAGE_SIZE
  const to = from + PAGE_SIZE - 1

  // 3. 服务端分页查询当前页
  const { data: pagedPrompts } = await buildBaseQuery()
    .order('id', { ascending: false })
    .range(from, to)

  const currentPrompts = (pagedPrompts || []) as PromptLibraryItem[]
  const currentIds = currentPrompts.map((p) => p.id)

  // 4. 只查当前页提示词的互动状态
  let interactions: { prompt_id: number; type: string }[] = []
  if (user && currentIds.length > 0) {
    const { data } = await supabase
      .from('prompt_interactions')
      .select('prompt_id, type')
      .eq('user_id', user.id)
      .in('prompt_id', currentIds)
    if (data) interactions = data
  }

  const { data: categories } = await supabase
    .from('prompt_categories')
    .select('*')
    .order('sort_order')

  return (
    <main className="page-container">
      <div className="ui-badge"><span className="ui-badge-dot"></span>PROMPT LIBRARY</div>
      <h1 className="ui-title"><span className="ui-title-gradient">提示词库</span></h1>
      <p className="ui-subtitle">汇集各类型高质量提示词，附带效果图与标签。点击即可复制，直接投入实战。</p>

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
        key={`${activeCat}-${page}`}
        initialPrompts={currentPrompts}
        categories={(categories || []) as PromptCategory[]}
        interactions={interactions}
        userId={user?.id || null}
        tree={tree}
        activeCat={activeCat}
        page={page}
        totalCount={totalCount}
        pageSize={PAGE_SIZE}
      />
    </main>
  )
}