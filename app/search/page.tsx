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

const PAGE_SIZE = 12
const ALL_SECTION_LIMIT = 6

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

const DEFAULT_HOT_TAGS = [
  'ChatGPT',
  'Midjourney',
  '即梦 AI',
  '剪映',
  'Kimi',
  'Vibe Coding',
  'AIGC',
  '作品集',
  '提示词',
  '组合工作流',
  '项目实战',
  '设计规范',
  'AI工具',
  '短视频',
  '电商主图',
  'Logo设计',
]

function normalizeType(raw?: string): SearchTypeKey {
  if (raw && TYPE_TABS.some(t => t.key === raw)) return raw as SearchTypeKey
  return 'all'
}

function getTypeLabel(type: SearchTypeKey) {
  return TYPE_TABS.find(t => t.key === type)?.label || ''
}

function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function escapePostgrestValue(q: string) {
  const escaped = q.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
  return `"%${escaped}%"`
}

function highlightText(text: string | null | undefined, query: string) {
  if (!text) return ''
  if (!query) return text

  try {
    const safe = escapeRegExp(query)
    const parts = text.split(new RegExp(`(${safe})`, 'gi'))
    return parts.map((part, i) =>
      part.toLowerCase() === query.toLowerCase() ? (
        <span key={i} style={{ color: 'var(--cyan)', fontWeight: 'bold' }}>
          {part}
        </span>
      ) : (
        part
      )
    )
  } catch {
    return text
  }
}

async function getHotTags(supabase: any): Promise<[string, number][]> {
  const [
    { data: promptTags },
    { data: toolTags },
    { data: portfolioTags },
    { data: courseChips },
    { data: profileSkills },
    { data: workflowTags },
    { data: projectChips },
  ] = await Promise.all([
    supabase.from('prompt_library').select('tags').not('tags', 'is', null).limit(500),
    supabase.from('tools').select('tags').not('tags', 'is', null).limit(200),
    supabase.from('portfolios').select('tags').not('tags', 'is', null).eq('status', 'approved').limit(200),
    supabase.from('courses').select('chips').not('chips', 'is', null).eq('status', 'approved').limit(200),
    supabase.from('profiles').select('skills').not('skills', 'is', null).limit(300),
    supabase.from('workflows').select('tags').eq('status', 'published').limit(200),
    supabase.from('project_items').select('chips').not('chips', 'is', null).limit(200),
  ])

  const tagCounts: Record<string, number> = {}

  const processArrayField = (data: any[] | null, field: string) => {
    data?.forEach((d: any) => {
      const arr = d?.[field]
      if (!Array.isArray(arr)) return
      arr.forEach((t: string) => {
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
  processArrayField(projectChips, 'chips')

  const sorted = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])

  const merged: [string, number][] = []
  const seen = new Set<string>()
  for (const [tag, count] of sorted) {
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    merged.push([tag, count])
    if (merged.length >= 40) break
  }

  for (const fallback of DEFAULT_HOT_TAGS) {
    const key = fallback.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    merged.push([fallback, 0])
    if (merged.length >= 40) break
  }

  return merged
}

type HotItem = {
  id: string
  href: string
  title: string
  subtitle: string
  badge: string
  coverUrl?: string | null
  icon?: string
}

async function getRecentHotItems(supabase: any): Promise<HotItem[]> {
  const [
    { data: workflows },
    { data: courses },
    { data: portfolios },
    { data: tools },
  ] = await Promise.all([
    supabase
      .from('workflows')
      .select('id, title, summary, difficulty, estimated_time, cover_icon')
      .eq('status', 'published')
      .order('sort_order', { ascending: true })
      .limit(4),
    supabase
      .from('courses')
      .select('id, title, description, icon, chips, access_level')
      .eq('status', 'approved')
      .order('approved_at', { ascending: false })
      .limit(4),
    supabase
      .from('portfolios')
      .select('id, title, content, cover_url, category, likes_count, collects_count')
      .eq('status', 'approved')
      .eq('is_public', true)
      .order('approved_at', { ascending: false })
      .limit(4),
    supabase
      .from('tools')
      .select('id, name, description, category, tags')
      .order('created_at', { ascending: false })
      .limit(4),
  ])

  const items: HotItem[] = []

  if (portfolios?.[0]) {
    const p = portfolios[0]
    items.push({
      id: `portfolio-${p.id}`,
      href: `/portfolio/${p.id}`,
      title: p.title,
      subtitle: p.likes_count ? `${p.likes_count} 人点赞` : (p.category || '作品广场精选'),
      badge: '作品',
      coverUrl: p.cover_url,
      icon: '🎨',
    })
  }

  if (courses?.[0]) {
    const c = courses[0]
    items.push({
      id: `course-${c.id}`,
      href: `/modules/${c.id}`,
      title: c.title,
      subtitle: c.chips?.[0] ? `# ${c.chips[0]}` : '热门课程',
      badge: '课程',
      icon: c.icon || '🎓',
    })
  }

  if (workflows?.[0]) {
    const w = workflows[0]
    items.push({
      id: `workflow-${w.id}`,
      href: `/workflows/${w.id}`,
      title: w.title,
      subtitle: `${w.difficulty || '入门'} · ${w.estimated_time || '实战流程'}`,
      badge: '工作流',
      icon: w.cover_icon || '🧭',
    })
  }

  if (tools?.[0]) {
    const t = tools[0]
    items.push({
      id: `tool-${t.id}`,
      href: `/tools/${t.id}`,
      title: t.name,
      subtitle: t.category ? '工具矩阵精选' : (t.description || 'AI 工具'),
      badge: '工具',
      icon: '🛠️',
    })
  }

  const fallbacks: HotItem[] = [
    ...(portfolios || []).slice(1).map((p: any) => ({
      id: `portfolio-${p.id}`,
      href: `/portfolio/${p.id}`,
      title: p.title,
      subtitle: p.likes_count ? `${p.likes_count} 人点赞` : (p.category || '作品广场精选'),
      badge: '作品',
      coverUrl: p.cover_url,
      icon: '🎨',
    })),
    ...(courses || []).slice(1).map((c: any) => ({
      id: `course-${c.id}`,
      href: `/modules/${c.id}`,
      title: c.title,
      subtitle: c.chips?.[0] ? `# ${c.chips[0]}` : '热门课程',
      badge: '课程',
      icon: c.icon || '🎓',
    })),
    ...(workflows || []).slice(1).map((w: any) => ({
      id: `workflow-${w.id}`,
      href: `/workflows/${w.id}`,
      title: w.title,
      subtitle: `${w.difficulty || '入门'} · ${w.estimated_time || '实战流程'}`,
      badge: '工作流',
      icon: w.cover_icon || '🧭',
    })),
    ...(tools || []).slice(1).map((t: any) => ({
      id: `tool-${t.id}`,
      href: `/tools/${t.id}`,
      title: t.name,
      subtitle: '工具矩阵精选',
      badge: '工具',
      icon: '🛠️',
    })),
  ]

  for (const f of fallbacks) {
    if (items.length >= 4) break
    if (!items.some(x => x.id === f.id)) items.push(f)
  }

  return items.slice(0, 4)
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

function SearchBar({
  defaultValue = '',
  hotTags,
}: {
  defaultValue?: string
  hotTags?: [string, number][]
}) {
  return (
    <div>
      <form
        action="/search"
        method="GET"
        className="search-bar-form"
        style={{
          display: 'flex',
          alignItems: 'stretch',
          background: 'var(--surface-card)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 14,
          overflow: 'hidden',
          maxWidth: 920,
        }}
      >
        <input
          type="text"
          name="q"
          defaultValue={defaultValue}
          placeholder="请输入搜索关键词"
          style={{
            flex: 1,
            minWidth: 0,
            padding: '15px 20px',
            background: 'transparent',
            border: 'none',
            color: 'var(--text-primary)',
            fontSize: 15,
            outline: 'none',
          }}
        />
        <button
          type="submit"
          style={{
            padding: '0 28px',
            border: 'none',
            background: 'linear-gradient(135deg, var(--cyan), var(--violet))',
            color: '#05070d',
            fontWeight: 800,
            fontSize: 14,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          ⌕ 搜索
        </button>
      </form>

      {hotTags && hotTags.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 16, maxWidth: 920 }}>
          {hotTags.slice(0, 16).map(([tag]) => (
            <Link
              key={tag}
              href={`/search?q=${encodeURIComponent(tag)}`}
              style={{
                padding: '8px 14px',
                borderRadius: 10,
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)',
                fontSize: 13,
                textDecoration: 'none',
              }}
            >
              {tag}
            </Link>
          ))}
          <Link
            href="/tools"
            style={{
              padding: '8px 14px',
              borderRadius: 10,
              background: 'rgba(139, 92, 246, 0.12)',
              border: '1px solid rgba(139, 92, 246, 0.45)',
              color: 'var(--violet)',
              fontSize: 13,
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            🔥 热门！实用的 300+ AI 工具
          </Link>
          <Link
            href="/modules"
            style={{
              padding: '8px 14px',
              borderRadius: 10,
              background: 'rgba(0, 212, 255, 0.1)',
              border: '1px solid rgba(0, 212, 255, 0.45)',
              color: 'var(--cyan)',
              fontSize: 13,
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            🏆 2026 最新 AI 好课
          </Link>
        </div>
      )}
    </div>
  )
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; page?: string }>
}) {
  const resolvedSearchParams = await searchParams
  const query = resolvedSearchParams.q?.trim() || ''
  const type = normalizeType(resolvedSearchParams.type)
  const rawPage = Number(resolvedSearchParams.page || '1')
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1

  const supabase = await createClient()

  // ===== 无关键词：热门标签 + 近期热门大厅 =====
  if (!query) {
    const [hotTags, recentHotItems] = await Promise.all([
      getHotTags(supabase),
      getRecentHotItems(supabase),
    ])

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

        <SearchBar hotTags={hotTags} />

        <section style={{ marginTop: 40 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              近期热门
            </h2>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 8,
                border: '1px solid rgba(0, 212, 255, 0.35)',
                background: 'rgba(0, 212, 255, 0.1)',
                color: 'var(--cyan)',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              查看榜单
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 18 }}>
            {(recentHotItems.length > 0 ? recentHotItems : []).map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="ui-card"
                style={{
                  padding: 0,
                  overflow: 'hidden',
                  textDecoration: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    aspectRatio: '16 / 10',
                    background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.35), rgba(139, 92, 246, 0.35))',
                    display: 'grid',
                    placeItems: 'center',
                    overflow: 'hidden',
                  }}
                >
                  {item.coverUrl ? (
                    <img
                      src={item.coverUrl}
                      alt={item.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <span style={{ fontSize: 44 }}>{item.icon || '✨'}</span>
                  )}
                  <span
                    style={{
                      position: 'absolute',
                      top: 10,
                      left: 10,
                      padding: '3px 8px',
                      borderRadius: 100,
                      background: 'rgba(5, 7, 13, 0.78)',
                      border: '1px solid rgba(0, 212, 255, 0.35)',
                      color: 'var(--cyan)',
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    {item.badge}
                  </span>
                </div>
                <div style={{ padding: '14px 14px 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      lineHeight: 1.45,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {item.title}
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
                    {item.subtitle}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <div className="ui-card" style={{ padding: '32px', marginTop: 36 }}>
          <h2
            style={{
              fontSize: '1.2rem',
              fontWeight: 'bold',
              marginBottom: '20px',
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
                  {count > 0 && (
                    <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>({count})</span>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    )
  }

  // ===== 有关键词：安全搜索各模块 =====
  const safePattern = escapePostgrestValue(query)
  const start = (page - 1) * PAGE_SIZE
  const end = start + PAGE_SIZE - 1

  const emptyResult = { data: [] as any[], count: 0, error: null as any }

  const fetchCourses = async (limitAll: boolean) => {
    try {
      let q = supabase
        .from('courses')
        .select('id, title, description, chips, icon, access_level', { count: 'exact' })
        .eq('status', 'approved')
        .or(`title.ilike.${safePattern},description.ilike.${safePattern}`)

      if (type === 'all' || limitAll) {
        q = q.limit(ALL_SECTION_LIMIT)
      } else {
        q = q.range(start, end)
      }
      const res = await q
      return { data: res.data || [], count: res.count || 0, error: res.error }
    } catch {
      return emptyResult
    }
  }

  const fetchProjects = async (limitAll: boolean) => {
    try {
      let q = supabase
        .from('project_items')
        .select('id, title, description, tag, chips', { count: 'exact' })
        .or(`title.ilike.${safePattern},description.ilike.${safePattern}`)

      if (type === 'all' || limitAll) {
        q = q.limit(ALL_SECTION_LIMIT)
      } else {
        q = q.range(start, end)
      }
      const res = await q
      return { data: res.data || [], count: res.count || 0, error: res.error }
    } catch {
      return emptyResult
    }
  }

  const fetchTools = async (limitAll: boolean) => {
    try {
      let q = supabase
        .from('tools')
        .select('id, name, description, tags, category', { count: 'exact' })
        .or(`name.ilike.${safePattern},description.ilike.${safePattern}`)

      if (type === 'all' || limitAll) {
        q = q.limit(ALL_SECTION_LIMIT)
      } else {
        q = q.range(start, end)
      }
      const res = await q
      return { data: res.data || [], count: res.count || 0, error: res.error }
    } catch {
      return emptyResult
    }
  }

  const fetchPrompts = async (limitAll: boolean) => {
    try {
      let q = supabase
        .from('prompt_library')
        .select('id, title, content, tags', { count: 'exact' })
        .or(`title.ilike.${safePattern},content.ilike.${safePattern}`)

      if (type === 'all' || limitAll) {
        q = q.limit(ALL_SECTION_LIMIT)
      } else {
        q = q.range(start, end)
      }
      const res = await q
      return { data: res.data || [], count: res.count || 0, error: res.error }
    } catch {
      return emptyResult
    }
  }

  const fetchPortfolios = async (limitAll: boolean) => {
    try {
      let q = supabase
        .from('portfolios')
        .select('id, title, content, tags, cover_url, category', { count: 'exact' })
        .eq('status', 'approved')
        .or(`title.ilike.${safePattern},content.ilike.${safePattern}`)

      if (type === 'all' || limitAll) {
        q = q.limit(ALL_SECTION_LIMIT)
      } else {
        q = q.range(start, end)
      }
      const res = await q
      return { data: res.data || [], count: res.count || 0, error: res.error }
    } catch {
      return emptyResult
    }
  }

  const fetchQuestions = async (limitAll: boolean) => {
    try {
      let q = supabase
        .from('community_questions')
        .select('id, title, content, user_name, created_at, admin_reply', { count: 'exact' })
        .eq('status', 'approved')
        .or(`title.ilike.${safePattern},content.ilike.${safePattern}`)

      if (type === 'all' || limitAll) {
        q = q.limit(ALL_SECTION_LIMIT)
      } else {
        q = q.range(start, end)
      }
      const res = await q
      return { data: res.data || [], count: res.count || 0, error: res.error }
    } catch {
      return emptyResult
    }
  }

  const fetchUsers = async (limitAll: boolean) => {
    try {
      let q = supabase
        .from('profiles')
        .select('id, username, avatar_url, bio, skills, role', { count: 'exact' })
        .or(`username.ilike.${safePattern},bio.ilike.${safePattern}`)

      if (type === 'all' || limitAll) {
        q = q.limit(ALL_SECTION_LIMIT)
      } else {
        q = q.range(start, end)
      }
      const res = await q
      return { data: res.data || [], count: res.count || 0, error: res.error }
    } catch {
      return emptyResult
    }
  }

  const fetchWorkflows = async (limitAll: boolean) => {
    try {
      let q = supabase
        .from('workflows')
        .select('id, title, summary, deliverable, difficulty, cover_icon, tags, steps', { count: 'exact' })
        .eq('status', 'published')
        .or(`title.ilike.${safePattern},summary.ilike.${safePattern},deliverable.ilike.${safePattern}`)

      if (type === 'all' || limitAll) {
        q = q.limit(ALL_SECTION_LIMIT)
      } else {
        q = q.range(start, end)
      }
      const res = await q
      return { data: res.data || [], count: res.count || 0, error: res.error }
    } catch {
      return emptyResult
    }
  }

  let courses: any[] = []
  let workflows: any[] = []
  let projects: any[] = []
  let tools: any[] = []
  let prompts: any[] = []
  let portfolios: any[] = []
  let questions: any[] = []
  let users: any[] = []

  const counts: Record<SearchTypeKey, number> = {
    all: 0,
    courses: 0,
    workflows: 0,
    projects: 0,
    tools: 0,
    prompts: 0,
    portfolios: 0,
    qa: 0,
    users: 0,
  }

  if (type === 'all') {
    const [
      courseRes,
      projectRes,
      toolRes,
      promptRes,
      portfolioRes,
      questionRes,
      userRes,
      workflowRes,
    ] = await Promise.all([
      fetchCourses(true),
      fetchProjects(true),
      fetchTools(true),
      fetchPrompts(true),
      fetchPortfolios(true),
      fetchQuestions(true),
      fetchUsers(true),
      fetchWorkflows(true),
    ])

    courses = courseRes.data
    projects = projectRes.data
    tools = toolRes.data
    prompts = promptRes.data
    portfolios = portfolioRes.data
    questions = questionRes.data
    users = userRes.data
    workflows = workflowRes.data

    counts.courses = courseRes.count
    counts.projects = projectRes.count
    counts.tools = toolRes.count
    counts.prompts = promptRes.count
    counts.portfolios = portfolioRes.count
    counts.qa = questionRes.count
    counts.users = userRes.count
    counts.workflows = workflowRes.count
    counts.all =
      counts.courses +
      counts.workflows +
      counts.projects +
      counts.tools +
      counts.prompts +
      counts.portfolios +
      counts.qa +
      counts.users
  } else if (type === 'courses') {
    const res = await fetchCourses(false)
    courses = res.data
    counts.courses = res.count
    counts.all = res.count
  } else if (type === 'workflows') {
    const res = await fetchWorkflows(false)
    workflows = res.data
    counts.workflows = res.count
    counts.all = res.count
  } else if (type === 'projects') {
    const res = await fetchProjects(false)
    projects = res.data
    counts.projects = res.count
    counts.all = res.count
  } else if (type === 'tools') {
    const res = await fetchTools(false)
    tools = res.data
    counts.tools = res.count
    counts.all = res.count
  } else if (type === 'prompts') {
    const res = await fetchPrompts(false)
    prompts = res.data
    counts.prompts = res.count
    counts.all = res.count
  } else if (type === 'portfolios') {
    const res = await fetchPortfolios(false)
    portfolios = res.data
    counts.portfolios = res.count
    counts.all = res.count
  } else if (type === 'qa') {
    const res = await fetchQuestions(false)
    questions = res.data
    counts.qa = res.count
    counts.all = res.count
  } else if (type === 'users') {
    const res = await fetchUsers(false)
    users = res.data
    counts.users = res.count
    counts.all = res.count
  }

  const totalResults = counts.all
  const currentTotal = type === 'all' ? totalResults : counts[type]
  const needHotTags = totalResults === 0 || currentTotal === 0

  const [hotTags, recentHotItems] = await Promise.all([
    needHotTags ? getHotTags(supabase) : Promise.resolve([] as [string, number][]),
    totalResults === 0 ? getRecentHotItems(supabase) : Promise.resolve([] as HotItem[]),
  ])

  const makeHref = (t: SearchTypeKey, targetPage?: number) => {
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    if (t !== 'all') params.set('type', t)
    if (targetPage && targetPage > 1) params.set('page', String(targetPage))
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
  const showProjects = (type === 'all' || type === 'projects') && projects.length > 0
  const showTools = (type === 'all' || type === 'tools') && tools.length > 0
  const showPrompts = (type === 'all' || type === 'prompts') && prompts.length > 0
  const showPortfolios = (type === 'all' || type === 'portfolios') && portfolios.length > 0
  const showQuestions = (type === 'all' || type === 'qa') && questions.length > 0
  const showUsers = (type === 'all' || type === 'users') && users.length > 0

  const totalPages = type === 'all' ? 1 : Math.max(1, Math.ceil(currentTotal / PAGE_SIZE))

  return (
    <main className="page-container" style={{ paddingTop: '96px' }}>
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
        <div className="ui-card" style={{ textAlign: 'center', padding: '52px 20px', borderStyle: 'dashed' }}>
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
                  # {tag} {count > 0 && <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>({count})</span>}
                </Link>
              ))}
            </div>
          )}

          <Link href="/search" style={{ display: 'inline-block', marginTop: '24px', color: 'var(--cyan)' }}>
            查看完整标签大厅 →
          </Link>
        </div>
      )}

      {totalResults === 0 && recentHotItems.length > 0 && (
        <section style={{ marginTop: 32 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              近期热门
            </h2>
            <Link
              href="/search"
              style={{
                padding: '4px 10px',
                borderRadius: 8,
                border: '1px solid rgba(0, 212, 255, 0.35)',
                background: 'rgba(0, 212, 255, 0.1)',
                color: 'var(--cyan)',
                fontSize: 12,
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              查看榜单
            </Link>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 18 }}>
            {recentHotItems.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="ui-card"
                style={{ padding: 0, overflow: 'hidden', textDecoration: 'none', display: 'flex', flexDirection: 'column' }}
              >
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    aspectRatio: '16 / 10',
                    background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.35), rgba(139, 92, 246, 0.35))',
                    display: 'grid',
                    placeItems: 'center',
                    overflow: 'hidden',
                  }}
                >
                  {item.coverUrl ? (
                    <img src={item.coverUrl} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <span style={{ fontSize: 44 }}>{item.icon || '✨'}</span>
                  )}
                  <span
                    style={{
                      position: 'absolute',
                      top: 10,
                      left: 10,
                      padding: '3px 8px',
                      borderRadius: 100,
                      background: 'rgba(5, 7, 13, 0.78)',
                      border: '1px solid rgba(0, 212, 255, 0.35)',
                      color: 'var(--cyan)',
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    {item.badge}
                  </span>
                </div>
                <div style={{ padding: '14px 14px 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      lineHeight: 1.45,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {item.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-dim)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.subtitle}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {totalResults > 0 && currentTotal === 0 && (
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
                  # {tag} {count > 0 && <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>({count})</span>}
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
                ({counts.courses})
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
            {type === 'all' && counts.courses > ALL_SECTION_LIMIT && (
              <div style={{ marginTop: 14 }}>
                <Link href={makeHref('courses')} style={{ color: 'var(--cyan)', fontSize: 13 }}>
                  查看全部课程结果（{counts.courses}） →
                </Link>
              </div>
            )}
          </section>
        )}

        {showWorkflows && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              🧭 组合工作流{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({counts.workflows})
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
            {type === 'all' && counts.workflows > ALL_SECTION_LIMIT && (
              <div style={{ marginTop: 14 }}>
                <Link href={makeHref('workflows')} style={{ color: 'var(--cyan)', fontSize: 13 }}>
                  查看全部工作流结果（{counts.workflows}） →
                </Link>
              </div>
            )}
          </section>
        )}

        {showProjects && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              💼 项目实战{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({counts.projects})
              </span>
            </h2>
            <div className="ui-grid-2">
              {projects.map((item: any) => (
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
            {type === 'all' && counts.projects > ALL_SECTION_LIMIT && (
              <div style={{ marginTop: 14 }}>
                <Link href={makeHref('projects')} style={{ color: 'var(--cyan)', fontSize: 13 }}>
                  查看全部项目结果（{counts.projects}） →
                </Link>
              </div>
            )}
          </section>
        )}

        {showTools && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              🛠️ 工具矩阵{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({counts.tools})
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
            {type === 'all' && counts.tools > ALL_SECTION_LIMIT && (
              <div style={{ marginTop: 14 }}>
                <Link href={makeHref('tools')} style={{ color: 'var(--cyan)', fontSize: 13 }}>
                  查看全部工具结果（{counts.tools}） →
                </Link>
              </div>
            )}
          </section>
        )}

        {showPrompts && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              📐 提示词库{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({counts.prompts})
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
            {type === 'all' && counts.prompts > ALL_SECTION_LIMIT && (
              <div style={{ marginTop: 14 }}>
                <Link href={makeHref('prompts')} style={{ color: 'var(--cyan)', fontSize: 13 }}>
                  查看全部提示词结果（{counts.prompts}） →
                </Link>
              </div>
            )}
          </section>
        )}

        {showPortfolios && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              🎨 作品广场{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({counts.portfolios})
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
            {type === 'all' && counts.portfolios > ALL_SECTION_LIMIT && (
              <div style={{ marginTop: 14 }}>
                <Link href={makeHref('portfolios')} style={{ color: 'var(--cyan)', fontSize: 13 }}>
                  查看全部作品结果（{counts.portfolios}） →
                </Link>
              </div>
            )}
          </section>
        )}

        {showQuestions && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              💬 问答互助{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({counts.qa})
              </span>
            </h2>
            <div className="ui-grid-2">
              {questions.map((item: any) => (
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
            {type === 'all' && counts.qa > ALL_SECTION_LIMIT && (
              <div style={{ marginTop: 14 }}>
                <Link href={makeHref('qa')} style={{ color: 'var(--cyan)', fontSize: 13 }}>
                  查看全部问答结果（{counts.qa}） →
                </Link>
              </div>
            )}
          </section>
        )}

        {showUsers && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              👤 用户{' '}
              <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>
                ({counts.users})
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
            {type === 'all' && counts.users > ALL_SECTION_LIMIT && (
              <div style={{ marginTop: 14 }}>
                <Link href={makeHref('users')} style={{ color: 'var(--cyan)', fontSize: 13 }}>
                  查看全部用户结果（{counts.users}） →
                </Link>
              </div>
            )}
          </section>
        )}
      </div>

      {type !== 'all' && totalPages > 1 && (
        <div
          style={{
            marginTop: 44,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          {page > 1 ? (
            <Link
              href={makeHref(type, page - 1)}
              style={{
                padding: '8px 18px',
                borderRadius: 100,
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
                fontSize: 13,
                textDecoration: 'none',
              }}
            >
              ← 上一页
            </Link>
          ) : (
            <span
              style={{
                padding: '8px 18px',
                borderRadius: 100,
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-dim)',
                fontSize: 13,
                opacity: 0.5,
              }}
            >
              ← 上一页
            </span>
          )}

          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            第 {page} / {totalPages} 页
          </span>

          {page < totalPages ? (
            <Link
              href={makeHref(type, page + 1)}
              style={{
                padding: '8px 18px',
                borderRadius: 100,
                border: '1px solid var(--cyan)',
                color: 'var(--cyan)',
                fontSize: 13,
                textDecoration: 'none',
                fontWeight: 700,
              }}
            >
              下一页 →
            </Link>
          ) : (
            <span
              style={{
                padding: '8px 18px',
                borderRadius: 100,
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-dim)',
                fontSize: 13,
                opacity: 0.5,
              }}
            >
              下一页 →
            </span>
          )}
        </div>
      )}
    </main>
  )
}