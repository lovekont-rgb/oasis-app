import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'

export const instant = false

function highlightText(text: string, query: string) {
  if (!text || !query) return text
  const parts = text.split(new RegExp(`(${query})`, 'gi'))
  return parts.map((part, i) => 
    part.toLowerCase() === query.toLowerCase() 
      ? <span key={i} style={{ color: 'var(--cyan)', fontWeight: 'bold' }}>{part}</span> 
      : part
  )
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const resolvedSearchParams = await searchParams
  const query = resolvedSearchParams.q?.trim() || ''

  const supabase = await createClient()

  // 如果没有输入关键词，展示“标签聚合大厅”
  if (!query) {
    const [{ data: promptTags }, { data: toolTags }, { data: portfolioTags }] = await Promise.all([
      supabase.from('prompt_library').select('tags').not('tags', 'is', null).limit(500),
      supabase.from('tools').select('tags').not('tags', 'is', null).limit(200),
      supabase.from('portfolios').select('tags').not('tags', 'is', null).eq('status', 'approved').limit(200)
    ])
    
    const tagCounts: Record<string, number> = {}
    const processTags = (data: any[]) => data?.forEach(d => d.tags?.forEach((t: string) => { tagCounts[t] = (tagCounts[t] || 0) + 1 }))
    processTags(promptTags || []); processTags(toolTags || []); processTags(portfolioTags || [])

    const hotTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 30)

    return (
      <main className="page-container" style={{ minHeight: '70vh', paddingTop: '100px' }}>
        <div className="ui-badge"><span className="ui-badge-dot"></span>GLOBAL SEARCH</div>
        <h1 className="ui-title">探索 <span className="ui-title-gradient">OASIS</span> 标签库</h1>
        <p className="ui-subtitle">点击下方热门标签，快速发现感兴趣的内容。</p>

        <div className="ui-card" style={{ padding: '40px' }}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '24px', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            全站热门标签
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
            {hotTags.map(([tag, count], i) => (
              <Link 
                key={tag} 
                href={`/search?q=${encodeURIComponent(tag)}`}
                style={{ 
                  padding: '8px 16px', borderRadius: '100px', background: 'rgba(0, 212, 255, 0.05)', border: '1px solid var(--border-subtle)',
                  display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none', transition: 'all 0.2s',
                  fontSize: i < 5 ? '15px' : '13px', 
                  color: i < 5 ? 'var(--cyan)' : 'var(--text-secondary)',
                  fontWeight: i < 5 ? 'bold' : 'normal'
                }}
              >
                # {tag} <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>({count})</span>
              </Link>
            ))}
          </div>
        </div>
      </main>
    )
  }

  // ==========================================
  // 【核心修复】：解决 Supabase 搜索 tags 报错的问题
  // ==========================================
  const searchPattern = `%${query}%`
  const queryLower = query.toLowerCase()

  // 1. 数据库只查标题和描述（最稳定）
  const [{ data: courses }, { data: projects }, { data: rawTools }, { data: rawPrompts }, { data: rawPortfolios }] = await Promise.all([
    supabase.from('courses').select('*').or(`title.ilike.${searchPattern},description.ilike.${searchPattern}`),
    supabase.from('project_items').select('*').or(`title.ilike.${searchPattern},description.ilike.${searchPattern}`),
    supabase.from('tools').select('*').or(`name.ilike.${searchPattern},description.ilike.${searchPattern}`),
    supabase.from('prompt_library').select('*').or(`title.ilike.${searchPattern},content.ilike.${searchPattern}`),
    supabase.from('portfolios').select('*').eq('status', 'approved').or(`title.ilike.${searchPattern},content.ilike.${searchPattern}`)
  ])

  // 2. 在内存中过滤标签匹配项（如果标签里包含了搜索词，也提取出来）
  const matchTags = (items: any[], tagsField: string) => {
    return items?.filter(item => item[tagsField]?.some((t: string) => t.toLowerCase().includes(queryLower)))
  }

  const tagMatchedTools = matchTags(rawTools || [], 'tags')
  const tagMatchedPrompts = matchTags(rawPrompts || [], 'tags')
  const tagMatchedPortfolios = matchTags(rawPortfolios || [], 'tags')

  // 3. 合并结果并去重
  const mergeData = (base: any[], extra: any[]) => {
    const map = new Map()
    base?.forEach(item => map.set(item.id, item))
    extra?.forEach(item => map.set(item.id, item))
    return Array.from(map.values())
  }

  const tools = mergeData(rawTools || [], tagMatchedTools)
  const prompts = mergeData(rawPrompts || [], tagMatchedPrompts)
  const portfolios = mergeData(rawPortfolios || [], tagMatchedPortfolios)

  const totalResults = (courses?.length || 0) + (projects?.length || 0) + tools.length + prompts.length + portfolios.length

  // 提取关联标签
  const relatedTags = new Set<string>()
  tools.forEach(t => t.tags?.forEach((tag: string) => relatedTags.add(tag)))
  prompts.forEach(p => p.tags?.forEach((tag: string) => relatedTags.add(tag)))
  portfolios.forEach(p => p.tags?.forEach((tag: string) => relatedTags.add(tag)))
  const relatedTagsArray = Array.from(relatedTags).slice(0, 8)

  return (
    <main className="page-container">
      <div style={{ marginBottom: '40px' }}>
        <div className="ui-badge"><span className="ui-badge-dot"></span>SEARCH RESULTS</div>
        <h1 className="ui-title">关于 “<span className="ui-title-gradient">{query}</span>” 的结果</h1>
        <p className="ui-subtitle">共找到 {totalResults} 条相关结果</p>
      </div>

      {relatedTagsArray.length > 0 && (
        <div style={{ marginBottom: '40px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '14px', color: 'var(--text-dim)' }}>猜你想找：</span>
          {relatedTagsArray.map(tag => (
            <Link key={tag} href={`/search?q=${encodeURIComponent(tag)}`} style={{ fontSize: '13px', color: 'var(--cyan)', padding: '4px 12px', borderRadius: '100px', border: '1px solid rgba(0,212,255,0.3)', textDecoration: 'none' }}>
              # {tag}
            </Link>
          ))}
        </div>
      )}

      {totalResults === 0 && (
        <div className="ui-card" style={{ textAlign: 'center', padding: '80px 20px', borderStyle: 'dashed' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🛸</div>
          <h2 style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>没有找到相关结果</h2>
          <p style={{ color: 'var(--text-secondary)' }}>试试换个关键词，或者去标签大厅看看。</p>
          <Link href="/search" style={{ display: 'inline-block', marginTop: '24px', color: 'var(--cyan)' }}>返回标签大厅 →</Link>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>
        {courses && courses.length > 0 && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>🎓 课程模块 <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>({courses.length})</span></h2>
            <div className="ui-grid-2">
              {courses.map(item => (
                <Link key={item.id} href={`/modules/${item.id}`} className="ui-card" style={{ textDecoration: 'none', display: 'block' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>{highlightText(item.title, query)}</h3>
                  <p style={{ fontSize: '13px', color: 'var(--text-dim)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{highlightText(item.description, query)}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {tools.length > 0 && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>🛠️ 工具矩阵 <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>({tools.length})</span></h2>
            <div className="ui-grid-3">
              {tools.map(item => (
                <Link key={item.id} href={`/tools/${item.id}`} className="ui-card" style={{ textDecoration: 'none', display: 'block' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '6px' }}>{highlightText(item.name, query)}</h3>
                  <p style={{ fontSize: '13px', color: 'var(--text-dim)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{highlightText(item.description, query)}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {prompts.length > 0 && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>📐 提示词库 <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>({prompts.length})</span></h2>
            <div className="ui-grid-2">
              {prompts.map(item => (
                <Link key={item.id} href="/prompt-library" className="ui-card" style={{ textDecoration: 'none', display: 'block' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>{highlightText(item.title, query)}</h3>
                  <p style={{ fontSize: '13px', color: 'var(--text-dim)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{highlightText(item.content, query)}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {portfolios.length > 0 && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>🎨 作品广场 <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>({portfolios.length})</span></h2>
            <div className="ui-grid-2">
              {portfolios.map(item => (
                <Link key={item.id} href={`/portfolio/${item.id}`} className="ui-card" style={{ textDecoration: 'none', display: 'block' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>{highlightText(item.title, query)}</h3>
                  <p style={{ fontSize: '13px', color: 'var(--text-dim)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{highlightText(item.content, query)}</p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}