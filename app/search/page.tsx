import Link from 'next/link'
import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'

export const instant = false

type SearchTypeKey =
  | 'all'
  | 'courses'
  | 'workflows'
  | 'projects'
  | 'tools'
  | 'prompts'
  | 'portfolios'
  | 'qa'
  | 'users'

const TYPE_TABS: { key: SearchTypeKey; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'courses', label: '课程' },
  { key: 'workflows', label: '工作流' },
  { key: 'projects', label: '项目' },
  { key: 'tools', label: '工具' },
  { key: 'prompts', label: '提示词' },
  { key: 'portfolios', label: '作品' },
  { key: 'qa', label: '问答' },
  { key: 'users', label: '用户' },
]

function normalizeType(raw?: string): SearchTypeKey {
  if (raw && TYPE_TABS.some(t => t.key === raw)) return raw as SearchTypeKey
  return 'all'
}

function getTypeLabel(type: SearchTypeKey) {
  return TYPE_TABS.find(t => t.key === type)?.label || ''
}

function highlightText(text: string | null | undefined, query: string) {
  if (!text || !query) return text || ''
  const parts = text.split(new RegExp(`(${query})`, 'gi'))
  return parts.map((part, i) =>
    part.toLowerCase() === query.toLowerCase() ? (
      <span key={i} style={{ color: 'var(--cyan)', fontWeight: 'bold' }}>
        {part}
      </span>
    ) : (
      part
    )
  )
}

async function getHotTags(supabase: any): Promise<[string, number][]> {
  const [
    { data: promptTags },
    { data: toolTags },
    { data: portfolioTags },
    { data: courseChips },
    { data: profileSkills },
    { data: workflowTags },
  ] = await Promise.all([
    supabase.from('prompt_library').select('tags').not('tags', 'is', null).limit(500),
    supabase.from('tools').select('tags').not('tags', 'is', null).limit(200),
    supabase.from('portfolios').select('tags').not('tags', 'is', null).eq('status', 'approved').limit(200),
    supabase.from('courses').select('chips').not('chips', 'is', null).eq('status', 'approved').limit(200),
    supabase.from('profiles').select('skills').not('skills', 'is', null).limit(300),
    supabase.from('workflows').select('tags').eq('status', 'published').limit(200),
  ])

  const tagCounts: Record<string, number> = {}
  const processArrayField = (data: any[] | null, field: string) => {
    data?.forEach((d: any) => {
      d?.[field]?.forEach((t: string) => {
        const clean = String(t || '').trim()
        if (!clean) return
        tagCounts[clean] = (tagCounts[clean] || 0) + 1
      })
    })
  }

  processArrayField(promptTags, 'tags')
  processArrayField(toolTags, 'tags')
  processArrayField(portfolioTags, 'tags')
  processArrayField(courseChips, 'chips')
  processArrayField(profileSkills, 'skills')
  processArrayField(workflowTags, 'tags')

  return Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string }>
}): Promise<Metadata> {
  const sp = await searchParams
  const query = sp.q?.trim() || ''
  const type = normalizeType(sp.type)

  if (!query) {
    return {
      title: '热门标签与全站搜索 - OASIS AIGC 学习平台',
      description:
        '浏览 OASIS 全站热门标签，快速发现 AIGC 课程、组合工作流、AI 工具、提示词、学员作品、问答与创作者。',
    }
  }

  const label = type === 'all' ? '' : getTypeLabel(type)
  return {
    title: `“${query}”的${label ? `${label}` : ''}搜索结果 - OASIS`,
    description: `在 OASIS 搜索“${query}”相关的${label || '课程、工作流、工具、提示词、作品、问答和用户'}。`,
  }
}

function SearchBar({ defaultValue = '' }: { defaultValue?: string }) {
  return (
    <form action="/search" method="GET" className="search-bar-form">
      <div style={{ position: 'relative', flex: 1 }}>
        <span
          style={{
            position: 'absolute',
            left: 16,
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--cyan)',
            fontSize: 15,
            fontWeight: 700,
            pointerEvents: 'none',
          }}
        >
          ⌕
        </span>
        <input
          type="text"
          name="q"
          defaultValue={defaultValue}
          placeholder="搜索课程、工作流、工具、提示词、作品、问答或用户..."
          style={{
            width: '100%',
            padding: '13px 16px 13px 42px',
            borderRadius: 100,
            background: 'var(--surface-card)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-primary)',
            fontSize: 15,
            outline: 'none',
          }}
        />
      </div>
      <button
        type="submit"
        style={{
          padding: '0 28px',
          borderRadius: 100,
          border: 'none',
          background: 'var(--cyan)',
          color: '#05070d',
          fontWeight: 700,
          fontSize: 14,
          cursor: 'pointer',
          boxShadow: '0 0 20px rgba(0,212,255,0.25)',
          whiteSpace: 'nowrap',
        }}
      >
        搜索
      </button>
    </form>
  )
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string }>
}) {
  const resolvedSearchParams = await searchParams
  const query = resolvedSearchParams.q?.trim() || ''
  const type = normalizeType(resolvedSearchParams.type)

  const supabase = await createClient()

  // ===== 无关键词：热门标签大厅 =====
  if (!query) {
    const hotTags = await getHotTags(supabase)

    return (
      <main className="page-container" style={{ minHeight: '70vh', paddingTop: '100px' }}>
        <div className="ui-badge">
          <span className="ui-badge-dot"></span>GLOBAL SEARCH
        </div>
        <h1 className="ui-title">
          探索 <span className="ui-title-gradient">OASIS</span> 标签库
        </h1>
        <p className="ui-subtitle" style={{ marginBottom: 24 }}>
          点击下方热门标签，快速发现感兴趣的内容；也可以直接输入关键词搜索全站。
        </p>

        <SearchBar />

        <div className="ui-card" style={{ padding: '40px' }}>
          <h2
            style={{
              fontSize: '1.2rem',
              fontWeight: 'bold',
              marginBottom: '24px',
              color: 'var(--text-primary)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            全站热门标签
          </h2>
          {hotTags.length === 0 ? (
            <p style={{ color: 'var(--text-dim)' }}>暂无热门标签。</p>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
              {hotTags.map(([tag, count], i) => (
                <Link
                  key={tag}
                  href={`/search?q=${encodeURIComponent(tag)}`}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '100px',
                    background: 'rgba(0, 212, 255, 0.05)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    textDecoration: 'none',
                    transition: 'all 0.2s',
                    fontSize: i < 5 ? '15px' : '13px',
                    color: i < 5 ? 'var(--cyan)' : 'var(--text-secondary)',
                    fontWeight: i < 5 ? 'bold' : 'normal',
                  }}
                >
                  # {tag}{' '}
                  <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>({count})</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    )
  }

  // ===== 有关键词：搜索各模块 =====
  const searchPattern = `%${query}%`
  const queryLower = query.toLowerCase()

  const [
    { data: rawCourses },
    { data: projects },
    { data: rawTools },
    { data: rawPrompts },
    { data: rawPortfolios },
    { data: questions },
    { data: rawUsers },
    { data: rawWorkflows },
  ] = await Promise.all([
    supabase
      .from('courses')
      .select('id, title, description, chips, icon, access_level')
      .eq('status', 'approved')
      .or(`title.ilike.${searchPattern},description.ilike.${searchPattern}`),
    supabase
      .from('project_items')
      .select('*')
      .or(`title.ilike.${searchPattern},description.ilike.${searchPattern}`),
    supabase
      .from('tools')
      .select('*')
      .or(`name.ilike.${searchPattern},description.ilike.${searchPattern}`),
    supabase
      .from('prompt_library')
      .select('*')
      .or(`title.ilike.${searchPattern},content.ilike.${searchPattern}`),
    supabase
      .from('portfolios')
      .select('*')
      .eq('status', 'approved')
      .or(`title.ilike.${searchPattern},content.ilike.${searchPattern}`),
    supabase
      .from('community_questions')
      .select('id, title, content, user_name, created_at, admin_reply')
      .eq('status', 'approved')
      .or(`title.ilike.${searchPattern},content.ilike.${searchPattern}`),
    supabase
      .from('profiles')
      .select('id, username, avatar_url, bio, skills, role')
      .or(`username.ilike.${searchPattern},bio.ilike.${searchPattern}`),
    supabase
      .from('workflows')
      .select('id, title, summary, deliverable, difficulty, cover_icon, tags, steps')
      .eq('status', 'published')
      .or(`title.ilike.${searchPattern},summary.ilike.${searchPattern},deliverable.ilike.${searchPattern}`),
  ])

  const matchArrayField = (items: any[] | null, field: string) =>
    (items || []).filter((item: any) =>
      item?.[field]?.some((t: string) => String(t || '').toLowerCase().includes(queryLower))
    )

  const mergeData = (base: any[] | null, extra: any[]) => {
    const map = new Map()
    base?.forEach((item: any) => map.set(item.id, item))
    extra?.forEach((item: any) => map.set(item.id, item))
    return Array.from(map.values())
  }

  const courses = mergeData(rawCourses, matchArrayField(rawCourses, 'chips'))
  const tools = mergeData(rawTools, matchArrayField(rawTools, 'tags'))
  const prompts = mergeData(rawPrompts, matchArrayField(rawPrompts, 'tags'))
  const portfolios = mergeData(rawPortfolios, matchArrayField(rawPortfolios, 'tags'))
  const users = mergeData(rawUsers, matchArrayField(rawUsers, 'skills'))
  const workflows = mergeData(rawWorkflows, matchArrayField(rawWorkflows, 'tags'))

  const counts: Record<SearchTypeKey, number> = {
    all: 0,
    courses: courses.length,
    workflows: workflows.length,
    projects: (projects || []).length,
    tools: tools.length,
    prompts: prompts.length,
    portfolios: portfolios.length,
    qa: (questions || []).length,
    users: users.length,
  }
  counts.all =
    counts.courses +
    counts.workflows +
    counts.projects +
    counts.tools +
    counts.prompts +
    counts.portfolios +
    counts.qa +
    counts.users

  const totalResults = counts.all
  const currentCount = counts[type]
  const needHotTags = totalResults === 0 || currentCount === 0
  const hotTags = needHotTags ? await getHotTags(supabase) : []

  const makeHref = (t: SearchTypeKey) => {
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    if (t !== 'all') params.set('type', t)
    const qs = params.toString()
    return qs ? `/search?${qs}` : '/search'
  }

  const relatedTags = new Set<string>()
  courses.forEach((c: any) => c.chips?.forEach((tag: string) => relatedTags.add(tag)))
  workflows.forEach((w: any) => w.tags?.forEach((tag: string) => relatedTags.add(tag)))
  tools.forEach((t: any) => t.tags?.forEach((tag: string) => relatedTags.add(tag)))
  prompts.forEach((p: any) => p.tags?.forEach((tag: string) => relatedTags.add(tag)))
  portfolios.forEach((p: any) => p.tags?.forEach((tag: string) => relatedTags.add(tag)))
  users.forEach((u: any) => u.skills?.forEach((tag: string) => relatedTags.add(tag)))
  const relatedTagsArray = Array.from(relatedTags).slice(0, 10)

  const showCourses = (type === 'all' || type === 'courses') && courses.length > 0
  const showWorkflows = (type === 'all' || type === 'workflows') && workflows.length > 0
  const showProjects = (type === 'all' || type === 'projects') && (projects?.length || 0) > 0
  const showTools = (type === 'all' || type === 'tools') && tools.length > 0
  const showPrompts = (type === 'all' || type === 'prompts') && prompts.length > 0
  const showPortfolios = (type === 'all' || type === 'portfolios') && portfolios.length > 0
  const showQuestions = (type === 'all' || type === 'qa') && (questions?.length || 0) > 0
  const showUsers = (type === 'all' || type === 'users') && users.length > 0

  return (
    <main className="page-container">
      <div style={{ marginBottom: '28px' }}>
        <div className="ui-badge">
          <span className="ui-badge-dot"></span>SEARCH RESULTS
        </div>
        <h1 className="ui-title" style={{ marginBottom: 12 }}>
          关于 “<span className="ui-title-gradient">{query}</span>” 的结果
        </h1>
        <p className="ui-subtitle" style={{ marginBottom: 20 }}>
          共找到 {totalResults} 条相关结果
        </p>

        <SearchBar defaultValue={query} />

        {totalResults > 0 && (
          <div className="search-filter-tabs">
            {TYPE_TABS.map(tab => {
              const active = type === tab.key
              return (
                <Link
                  key={tab.key}
                  href={makeHref(tab.key)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 100,
                    fontSize: 13,
                    textDecoration: 'none',
                    border: `1px solid ${active ? 'var(--cyan)' : 'var(--border-subtle)'}`,
                    background: active ? 'var(--cyan)' : 'transparent',
                    color: active ? '#05070d' : 'var(--text-secondary)',
                    fontWeight: active ? 700 : 400,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tab.label}{' '}
                  <span style={{ fontSize: 11, opacity: 0.85 }}>({counts[tab.key]})</span>
                </Link>
              )
            })}
          </div>
        )}
      </div>

      {relatedTagsArray.length > 0 && (
        <div style={{ marginBottom: '32px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '14px', color: 'var(--text-dim)' }}>猜你想找：</span>
          {relatedTagsArray.map(tag => (
            <Link
              key={tag}
              href={`/search?q=${encodeURIComponent(tag)}`}
              style={{
                fontSize: '13px',
                color: 'var(--cyan)',
                padding: '4px 12px',
                borderRadius: '100px',
                border: '1px solid rgba(0,212,255,0.3)',
                textDecoration: 'none',
              }}
            >
              # {tag}
            </Link>
          ))}
        </div>
      )}

      {totalResults === 0 && (
        <div className="ui-card" style={{ textAlign: 'center', padding: '60px 20px', borderStyle: 'dashed' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🛸</div>
          <h2 style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>
            没有找到相关结果
          </h2>
          <p style={{ color: 'var(--text-secondary)' }}>试试换个关键词，或者点下面的热门标签看看。</p>

          {hotTags.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 24 }}>
              {hotTags.slice(0, 20).map(([tag, count]) => (
                <Link
                  key={tag}
                  href={`/search?q=${encodeURIComponent(tag)}`}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 100,
                    background: 'rgba(0,212,255,0.05)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--cyan)',
                    fontSize: 13,
                    textDecoration: 'none',
                  }}
                >
                  # {tag} <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>({count})</span>
                </Link>
              ))}
            </div>
          )}

          <Link href="/search" style={{ display: 'inline-block', marginTop: '24px', color: 'var(--cyan)' }}>
            查看完整标签大厅 →
          </Link>
        </div>
      )}

      {totalResults > 0 && currentCount === 0 && (
        <div className="ui-card" style={{ textAlign: 'center', padding: '48px 20px', borderStyle: 'dashed' }}>
          <div style={{ fontSize: '40px', marginBottom: '12px' }}>🔍</div>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
            当前筛选「{getTypeLabel(type)}」下没有找到相关结果
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
            可以查看全部结果，或者点下面的热门标签换个方向。
          </p>
          <div style={{ marginTop: 14 }}>
            <Link href={makeHref('all')} style={{ color: 'var(--cyan)', fontSize: 14 }}>
              查看全部结果 →
            </Link>
          </div>
          {hotTags.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 20 }}>
              {hotTags.slice(0, 20).map(([tag, count]) => (
                <Link
                  key={tag}
                  href={`/search?q=${encodeURIComponent(tag)}`}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 100,
                    background: 'rgba(0,212,255,0.05)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--cyan)',
                    fontSize: 13,
                    textDecoration: 'none',
                  }}
                >
                  # {tag} <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>({count})</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>
        {showCourses && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              🎓 课程模块{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({courses.length})
              </span>
            </h2>
            <div className="ui-grid-2">
              {courses.map((item: any) => (
                <Link key={item.id} href={`/modules/${item.id}`} className="ui-card" style={{ textDecoration: 'none', display: 'block' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>
                    {item.icon} {highlightText(item.title, query)}
                  </h3>
                  <p
                    style={{
                      fontSize: '13px',
                      color: 'var(--text-dim)',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {highlightText(item.description, query)}
                  </p>
                  {item.chips?.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                      {item.chips.slice(0, 5).map((chip: string) => (
                        <span
                          key={chip}
                          style={{
                            fontSize: 11,
                            padding: '2px 8px',
                            borderRadius: 100,
                            border: '1px solid var(--border-subtle)',
                            color: 'var(--text-dim)',
                          }}
                        >
                          # {chip}
                        </span>
                      ))}
                    </div>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}

        {showWorkflows && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              🧭 组合工作流{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({workflows.length})
              </span>
            </h2>
            <div className="ui-grid-3">
              {workflows.map((item: any) => {
                const steps: any[] = Array.isArray(item.steps) ? item.steps : []
                const toolChain: string[] = Array.from(
                  new Set<string>(
                    steps.map((s: any) => (s?.tool_name ? String(s.tool_name) : '')).filter(Boolean)
                  )
                )
                return (
                  <Link
                    key={item.id}
                    href={`/workflows/${item.id}`}
                    className="ui-card"
                    style={{ textDecoration: 'none', display: 'flex', flexDirection: 'column' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <span style={{ fontSize: 24 }}>{item.cover_icon || '🎬'}</span>
                      <span
                        style={{
                          fontSize: 11,
                          padding: '2px 8px',
                          borderRadius: 100,
                          border: '1px solid rgba(0,212,255,0.3)',
                          color: 'var(--cyan)',
                        }}
                      >
                        {item.difficulty || '入门'}
                      </span>
                    </div>
                    <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>
                      {highlightText(item.title, query)}
                    </h3>
                    <p
                      style={{
                        fontSize: '13px',
                        color: 'var(--text-dim)',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        marginBottom: 12,
                      }}
                    >
                      {highlightText(item.summary, query)}
                    </p>
                    {toolChain.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginBottom: 10 }}>
                        {toolChain.slice(0, 4).map((t, i) => (
                          <span key={t} style={{ display: 'flex', alignItems: 'center' }}>
                            {i > 0 && <span style={{ color: 'var(--text-dim)', fontSize: 12, margin: '0 2px' }}>→</span>}
                            <span
                              style={{
                                fontSize: 11,
                                padding: '2px 8px',
                                borderRadius: 100,
                                background: 'rgba(123,97,255,0.1)',
                                border: '1px solid rgba(123,97,255,0.3)',
                                color: 'var(--violet)',
                              }}
                            >
                              {t}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                    <span style={{ fontSize: '12px', color: 'var(--cyan)', marginTop: 'auto' }}>
                      查看完整流程 →
                    </span>
                  </Link>
                )
              })}
            </div>
          </section>
        )}

        {showProjects && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              💼 项目实战{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({projects?.length || 0})
              </span>
            </h2>
            <div className="ui-grid-2">
              {(projects || []).map((item: any) => (
                <Link key={item.id} href={`/projects/${item.id}`} className="ui-card" style={{ textDecoration: 'none', display: 'block' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>
                    {highlightText(item.title, query)}
                  </h3>
                  <p
                    style={{
                      fontSize: '13px',
                      color: 'var(--text-dim)',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {highlightText(item.description, query)}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {showTools && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              🛠️ 工具矩阵{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({tools.length})
              </span>
            </h2>
            <div className="ui-grid-3">
              {tools.map((item: any) => (
                <Link key={item.id} href={`/tools/${item.id}`} className="ui-card" style={{ textDecoration: 'none', display: 'block' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '6px' }}>
                    {highlightText(item.name, query)}
                  </h3>
                  <p
                    style={{
                      fontSize: '13px',
                      color: 'var(--text-dim)',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {highlightText(item.description, query)}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {showPrompts && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              📐 提示词库{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({prompts.length})
              </span>
            </h2>
            <div className="ui-grid-2">
              {prompts.map((item: any) => (
                <Link key={item.id} href="/prompt-library" className="ui-card" style={{ textDecoration: 'none', display: 'block' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>
                    {highlightText(item.title, query)}
                  </h3>
                  <p
                    style={{
                      fontSize: '13px',
                      color: 'var(--text-dim)',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {highlightText(item.content, query)}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {showPortfolios && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              🎨 作品广场{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({portfolios.length})
              </span>
            </h2>
            <div className="ui-grid-2">
              {portfolios.map((item: any) => (
                <Link key={item.id} href={`/portfolio/${item.id}`} className="ui-card" style={{ textDecoration: 'none', display: 'block' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>
                    {highlightText(item.title, query)}
                  </h3>
                  <p
                    style={{
                      fontSize: '13px',
                      color: 'var(--text-dim)',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {highlightText(item.content, query)}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {showQuestions && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              💬 问答互助{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({questions?.length || 0})
              </span>
            </h2>
            <div className="ui-grid-2">
              {(questions || []).map((item: any) => (
                <Link
                  key={item.id}
                  href={`/community/qa#q-${item.id}`}
                  className="ui-card"
                  style={{ textDecoration: 'none', display: 'block' }}
                >
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>
                    {highlightText(item.title, query)}
                  </h3>
                  <p
                    style={{
                      fontSize: '13px',
                      color: 'var(--text-dim)',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {highlightText(item.content, query)}
                  </p>
                  <p style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 8 }}>
                    {item.user_name || '匿名用户'} · {new Date(item.created_at).toLocaleDateString()}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {showUsers && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              👤 用户{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({users.length})
              </span>
            </h2>
            <div className="ui-grid-3">
              {users.map((u: any) => (
                <Link
                  key={u.id}
                  href={`/user/${u.id}`}
                  className="ui-card"
                  style={{ textDecoration: 'none', display: 'flex', gap: 12, alignItems: 'center' }}
                >
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, var(--violet), var(--cyan))',
                      overflow: 'hidden',
                      display: 'grid',
                      placeItems: 'center',
                      color: '#fff',
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {u.avatar_url ? (
                      <img
                        src={u.avatar_url}
                        alt={u.username || ''}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      (u.username || 'U').charAt(0).toUpperCase()
                    )}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {highlightText(u.username || '未命名用户', query)}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: 'var(--text-dim)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {highlightText(u.bio || '暂无简介', query)}
                    </div>
                    {u.skills?.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                        {u.skills.slice(0, 3).map((skill: string) => (
                          <span
                            key={skill}
                            style={{
                              fontSize: 10,
                              padding: '1px 6px',
                              borderRadius: 100,
                              border: '1px solid var(--border-subtle)',
                              color: 'var(--cyan)',
                            }}
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}