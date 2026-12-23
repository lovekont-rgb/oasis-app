import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'

export const instant = false

function highlightText(text: string | null | undefined, query: string) {
  if (!text || !query) return text || ''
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

  // ===== 无关键词：热门标签大厅 =====
  if (!query) {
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

    const hotTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 40)

    return (
      <main className="page-container" style={{ minHeight: '70vh', paddingTop: '100px' }}>
        <div className="ui-badge"><span className="ui-badge-dot"></span>GLOBAL SEARCH</div>
        <h1 className="ui-title">探索 <span className="ui-title-gradient">OASIS</span> 标签库</h1>
        <p className="ui-subtitle">点击下方热门标签，快速发现感兴趣的内容。</p>

        <div className="ui-card" style={{ padding: '40px' }}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '24px', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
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
                  # {tag} <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>({count})</span>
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

  const matchArrayField = (items: any[] | null, field: string) => {
    return (items || []).filter((item: any) =>
      item?.[field]?.some((t: string) => String(t || '').toLowerCase().includes(queryLower))
    )
  }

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

  const totalResults =
    courses.length +
    workflows.length +
    (projects?.length || 0) +
    tools.length +
    prompts.length +
    portfolios.length +
    (questions?.length || 0) +
    users.length

  const relatedTags = new Set<string>()
  courses.forEach((c: any) => c.chips?.forEach((tag: string) => relatedTags.add(tag)))
  workflows.forEach((w: any) => w.tags?.forEach((tag: string) => relatedTags.add(tag)))
  tools.forEach((t: any) => t.tags?.forEach((tag: string) => relatedTags.add(tag)))
  prompts.forEach((p: any) => p.tags?.forEach((tag: string) => relatedTags.add(tag)))
  portfolios.forEach((p: any) => p.tags?.forEach((tag: string) => relatedTags.add(tag)))
  users.forEach((u: any) => u.skills?.forEach((tag: string) => relatedTags.add(tag)))
  const relatedTagsArray = Array.from(relatedTags).slice(0, 10)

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
            <Link
              key={tag}
              href={`/search?q=${encodeURIComponent(tag)}`}
              style={{ fontSize: '13px', color: 'var(--cyan)', padding: '4px 12px', borderRadius: '100px', border: '1px solid rgba(0,212,255,0.3)', textDecoration: 'none' }}
            >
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
        {courses.length > 0 && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              🎓 课程模块 <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>({courses.length})</span>
            </h2>
            <div className="ui-grid-2">
              {courses.map((item: any) => (
                <Link key={item.id} href={`/modules/${item.id}`} className="ui-card" style={{ textDecoration: 'none', display: 'block' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>
                    {item.icon} {highlightText(item.title, query)}
                  </h3>
                  <p style={{ fontSize: '13px', color: 'var(--text-dim)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {highlightText(item.description, query)}
                  </p>
                  {item.chips?.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                      {item.chips.slice(0, 5).map((chip: string) => (
                        <span key={chip} style={{ fontSize: 11, padding: '2px 8px', borderRadius: 100, border: '1px solid var(--border-subtle)', color: 'var(--text-dim)' }}>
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

        {workflows.length > 0 && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              🧭 组合工作流 <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>({workflows.length})</span>
            </h2>
            <div className="ui-grid-3">
              {workflows.map((item: any) => {
                const steps: any[] = Array.isArray(item.steps) ? item.steps : []
                const toolChain: string[] = Array.from(
                  new Set<string>(
                    steps
                      .map((s: any) => (s?.tool_name ? String(s.tool_name) : ''))
                      .filter(Boolean)
                  )
                )
                return (
                  <Link key={item.id} href={`/workflows/${item.id}`} className="ui-card" style={{ textDecoration: 'none', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <span style={{ fontSize: 24 }}>{item.cover_icon || '🎬'}</span>
                      <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 100, border: '1px solid rgba(0,212,255,0.3)', color: 'var(--cyan)' }}>
                        {item.difficulty || '入门'}
                      </span>
                    </div>
                    <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>
                      {highlightText(item.title, query)}
                    </h3>
                    <p style={{ fontSize: '13px', color: 'var(--text-dim)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', marginBottom: 12 }}>
                      {highlightText(item.summary, query)}
                    </p>
                    {toolChain.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginBottom: 10 }}>
                        {toolChain.slice(0, 4).map((t, i) => (
                          <span key={t} style={{ display: 'flex', alignItems: 'center' }}>
                            {i > 0 && <span style={{ color: 'var(--text-dim)', fontSize: 12, margin: '0 2px' }}>→</span>}
                            <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 100, background: 'rgba(123,97,255,0.1)', border: '1px solid rgba(123,97,255,0.3)', color: 'var(--violet)' }}>
                              {t}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                    <span style={{ fontSize: '12px', color: 'var(--cyan)', marginTop: 'auto' }}>查看完整流程 →</span>
                  </Link>
                )
              })}
            </div>
          </section>
        )}

        {projects && projects.length > 0 && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              💼 项目实战 <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>({projects.length})</span>
            </h2>
            <div className="ui-grid-2">
              {projects.map((item: any) => (
                <Link key={item.id} href={`/projects/${item.id}`} className="ui-card" style={{ textDecoration: 'none', display: 'block' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>{highlightText(item.title, query)}</h3>
                  <p style={{ fontSize: '13px', color: 'var(--text-dim)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{highlightText(item.description, query)}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {tools.length > 0 && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              🛠️ 工具矩阵 <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>({tools.length})</span>
            </h2>
            <div className="ui-grid-3">
              {tools.map((item: any) => (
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
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              📐 提示词库 <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>({prompts.length})</span>
            </h2>
            <div className="ui-grid-2">
              {prompts.map((item: any) => (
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
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              🎨 作品广场 <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>({portfolios.length})</span>
            </h2>
            <div className="ui-grid-2">
              {portfolios.map((item: any) => (
                <Link key={item.id} href={`/portfolio/${item.id}`} className="ui-card" style={{ textDecoration: 'none', display: 'block' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>{highlightText(item.title, query)}</h3>
                  <p style={{ fontSize: '13px', color: 'var(--text-dim)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{highlightText(item.content, query)}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {questions && questions.length > 0 && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              💬 问答互助 <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>({questions.length})</span>
            </h2>
            <div className="ui-grid-2">
              {questions.map((item: any) => (
                <Link key={item.id} href={`/community/qa#q-${item.id}`} className="ui-card" style={{ textDecoration: 'none', display: 'block' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>{highlightText(item.title, query)}</h3>
                  <p style={{ fontSize: '13px', color: 'var(--text-dim)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{highlightText(item.content, query)}</p>
                  <p style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 8 }}>
                    {item.user_name || '匿名用户'} · {new Date(item.created_at).toLocaleDateString()}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {users.length > 0 && (
          <section>
            <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '20px', fontSize: '1.4rem' }}>
              👤 用户 <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 'normal' }}>({users.length})</span>
            </h2>
            <div className="ui-grid-3">
              {users.map((u: any) => (
                <Link key={u.id} href={`/user/${u.id}`} className="ui-card" style={{ textDecoration: 'none', display: 'flex', gap: 12, alignItems: 'center' }}>
                  <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'linear-gradient(135deg, var(--violet), var(--cyan))', overflow: 'hidden', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700, flexShrink: 0 }}>
                    {u.avatar_url ? (
                      <img src={u.avatar_url} alt={u.username || ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      (u.username || 'U').charAt(0).toUpperCase()
                    )}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {highlightText(u.username || '未命名用户', query)}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-dim)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {highlightText(u.bio || '暂无简介', query)}
                    </div>
                    {u.skills?.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                        {u.skills.slice(0, 3).map((skill: string) => (
                          <span key={skill} style={{ fontSize: 10, padding: '1px 6px', borderRadius: 100, border: '1px solid var(--border-subtle)', color: 'var(--cyan)' }}>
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