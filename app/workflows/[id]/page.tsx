import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import CopyButton from './CopyButton'

export const instant = false

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const supabase = await createClient()
  const { data: wf } = await supabase.from('workflows').select('title, summary, status').eq('id', id).single()
  if (!wf || wf.status !== 'published') return { title: '工作流未找到 - OASIS' }
  return {
    title: `${wf.title} - OASIS 组合工作流`,
    description: wf.summary || '组合工作流实战指南',
  }
}

export default async function WorkflowDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: wf } = await supabase.from('workflows').select('*').eq('id', id).single()
  if (!wf || wf.status !== 'published') notFound()

  const steps: any[] = Array.isArray(wf.steps) ? wf.steps : []

  // 一次性取需要的工具、课程、提示词、项目
  const toolIds = Array.from(new Set(steps.map((s: any) => s?.tool_id).filter(Boolean)))
  const courseIds = Array.isArray(wf.course_ids) ? wf.course_ids : []
  const promptIds = Array.isArray(wf.prompt_ids) ? wf.prompt_ids : []
  const projectIds = Array.isArray(wf.project_ids) ? wf.project_ids : []

  const [toolsRes, coursesRes, promptsRes, projectsRes] = await Promise.all([
    toolIds.length > 0
      ? supabase.from('tools').select('id, name, description, pricing, category').in('id', toolIds)
      : Promise.resolve({ data: [] as any[] }),
    courseIds.length > 0
      ? supabase.from('courses').select('id, title, icon, description').in('id', courseIds).eq('status', 'approved')
      : Promise.resolve({ data: [] as any[] }),
    promptIds.length > 0
      ? supabase.from('prompt_library').select('id, title, content').in('id', promptIds)
      : Promise.resolve({ data: [] as any[] }),
    projectIds.length > 0
      ? supabase.from('project_items').select('id, title, description').in('id', projectIds)
      : Promise.resolve({ data: [] as any[] }),
  ])

  const toolMap = new Map((toolsRes.data || []).map((t: any) => [t.id, t]))
  const courses = coursesRes.data || []
  const prompts = promptsRes.data || []
  const projects = projectsRes.data || []

  const toolChain: { id: number | null; name: string }[] = []
  const seenNames = new Set<string>()
  steps.forEach((s: any) => {
    if (s?.tool_name && !seenNames.has(s.tool_name)) {
      seenNames.add(s.tool_name)
      toolChain.push({ id: s.tool_id || null, name: s.tool_name })
    }
  })

  return (
    <main className="page-container">

      <div style={{ marginBottom: 24, fontSize: 14, color: 'var(--text-dim)' }}>
        <Link href="/tools" style={{ color: 'var(--text-dim)', textDecoration: 'none' }}>工具矩阵</Link>
        <span style={{ margin: '0 8px' }}>/</span>
        <Link href="/workflows" style={{ color: 'var(--text-dim)', textDecoration: 'none' }}>组合工作流</Link>
        <span style={{ margin: '0 8px' }}>/</span>
        <span style={{ color: 'var(--cyan)' }}>{wf.title}</span>
      </div>

      {/* 标题区 */}
      <div style={{ marginBottom: 40 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          <span style={{ fontSize: 28 }}>{wf.cover_icon || '🎬'}</span>
          <span style={{ fontSize: 12, padding: '4px 12px', borderRadius: 100, border: '1px solid rgba(0,212,255,0.3)', color: 'var(--cyan)', background: 'rgba(0,212,255,0.05)', fontFamily: 'Orbitron, monospace', alignSelf: 'center' }}>
            {wf.difficulty || '入门'}
          </span>
          {wf.estimated_time && (
            <span style={{ fontSize: 12, padding: '4px 12px', borderRadius: 100, border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)', alignSelf: 'center' }}>
              ⏱ {wf.estimated_time}
            </span>
          )}
        </div>
        <h1 className="ui-title" style={{ fontSize: 'clamp(2rem, 4.5vw, 3rem)', marginBottom: 16 }}>
          {wf.title}
        </h1>
        <p className="ui-subtitle" style={{ maxWidth: 780, marginBottom: 24 }}>
          {wf.summary || '跟着步骤做出可验证成果。'}
        </p>

        {wf.deliverable && (
          <div className="ui-card" style={{ display: 'inline-block', padding: '14px 20px', marginBottom: 12 }}>
            <span style={{ fontSize: 12, color: 'var(--text-dim)', marginRight: 8 }}>交付物</span>
            <span style={{ fontSize: 15, color: 'var(--cyan)', fontWeight: 700 }}>{wf.deliverable}</span>
          </div>
        )}

        {toolChain.length > 0 && (
          <div style={{ marginTop: 20 }}>
            <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 10, fontFamily: 'Orbitron, monospace', letterSpacing: '0.1em' }}>
              TOOL CHAIN
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              {toolChain.map((t, i) => (
                <span key={t.name} style={{ display: 'flex', alignItems: 'center' }}>
                  {i > 0 && <span style={{ color: 'var(--text-dim)', margin: '0 6px' }}>→</span>}
                  {t.id ? (
                    <Link
                      href={`/tools/${t.id}`}
                      style={{ fontSize: 13, padding: '6px 14px', borderRadius: 100, background: 'rgba(123,97,255,0.1)', border: '1px solid rgba(123,97,255,0.3)', color: 'var(--violet)', textDecoration: 'none', fontWeight: 600 }}
                    >
                      {t.name}
                    </Link>
                  ) : (
                    <span style={{ fontSize: 13, padding: '6px 14px', borderRadius: 100, background: 'rgba(123,97,255,0.1)', border: '1px solid rgba(123,97,255,0.3)', color: 'var(--violet)', fontWeight: 600 }}>
                      {t.name}
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}

        {Array.isArray(wf.tags) && wf.tags.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>
            {wf.tags.map((tag: string, i: number) => (
              <Link
                key={i}
                href={`/search?q=${encodeURIComponent(tag)}`}
                style={{ fontSize: 12, padding: '3px 10px', borderRadius: 100, border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)', textDecoration: 'none' }}
              >
                # {tag}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* 分步流程 */}
      <h2 className="ui-section-title" style={{ marginTop: 40 }}>分步流程</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {steps.length === 0 ? (
          <div className="ui-card" style={{ color: 'var(--text-dim)' }}>该工作流暂无步骤。</div>
        ) : (
          steps.map((step: any, i: number) => {
            const tool = step.tool_id ? toolMap.get(step.tool_id) : null
            return (
              <div key={i} className="ui-card" style={{ padding: 28 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 16 }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(0,212,255,0.1)', color: 'var(--cyan)', display: 'grid', placeItems: 'center', fontWeight: 800, border: '1px solid var(--cyan)', flexShrink: 0, fontFamily: 'Orbitron, monospace' }}>
                    {i + 1}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
                      {step.title}
                    </h3>
                    <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.8, margin: 0 }}>
                      {step.desc}
                    </p>
                  </div>
                  {step.tool_name && (
                    <div style={{ flexShrink: 0 }}>
                      {tool ? (
                        <Link
                          href={`/tools/${tool.id}`}
                          style={{ fontSize: 12, padding: '6px 12px', borderRadius: 100, background: 'rgba(123,97,255,0.1)', border: '1px solid rgba(123,97,255,0.3)', color: 'var(--violet)', textDecoration: 'none', fontWeight: 600 }}
                        >
                          {step.tool_name} →
                        </Link>
                      ) : (
                        <span style={{ fontSize: 12, padding: '6px 12px', borderRadius: 100, background: 'rgba(123,97,255,0.1)', border: '1px solid rgba(123,97,255,0.3)', color: 'var(--violet)', fontWeight: 600 }}>
                          {step.tool_name}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {step.prompt_sample && (
                  <div style={{ background: 'rgba(0,0,0,0.25)', border: '1px solid var(--border-subtle)', borderRadius: 10, padding: 16, marginBottom: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <span style={{ fontSize: 12, color: 'var(--cyan)', fontWeight: 700, fontFamily: 'Orbitron, monospace' }}>示例提示词</span>
                      <CopyButton text={step.prompt_sample} />
                    </div>
                    <pre style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'inherit', lineHeight: 1.8 }}>
                      {step.prompt_sample}
                    </pre>
                  </div>
                )}

                {step.tips && (
                  <div style={{ background: 'rgba(255,180,60,0.06)', borderLeft: '3px solid var(--warn)', borderRadius: '0 8px 8px 0', padding: '12px 16px', marginBottom: 14 }}>
                    <span style={{ fontSize: 12, color: 'var(--warn)', fontWeight: 700, marginRight: 8 }}>避坑提示</span>
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>{step.tips}</span>
                  </div>
                )}

                {step.output && (
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    <span style={{ color: 'var(--green)', fontWeight: 700, marginRight: 8 }}>本步产出</span>
                    {step.output}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* 配套学习 */}
      {(courses.length > 0 || prompts.length > 0 || projects.length > 0) && (
        <>
          <h2 className="ui-section-title" style={{ marginTop: 60 }}>配套学习</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
            {courses.length > 0 && (
              <div className="ui-card" style={{ padding: 24 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 14 }}>关联课程</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {courses.map((c: any) => (
                    <Link key={c.id} href={`/modules/${c.id}`} style={{ textDecoration: 'none', fontSize: 14, color: 'var(--cyan)' }}>
                      {c.icon} {c.title} →
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {prompts.length > 0 && (
              <div className="ui-card" style={{ padding: 24 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 14 }}>关联提示词</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {prompts.map((p: any) => (
                    <Link key={p.id} href="/prompt-library" style={{ textDecoration: 'none', fontSize: 14, color: 'var(--cyan)' }}>
                      {p.title} →
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {projects.length > 0 && (
              <div className="ui-card" style={{ padding: 24 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 14 }}>关联项目实战</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {projects.map((p: any) => (
                    <Link key={p.id} href={`/projects/${p.id}`} style={{ textDecoration: 'none', fontSize: 14, color: 'var(--cyan)' }}>
                      {p.title} →
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* 底部行动 */}
      <div style={{ marginTop: 60, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Link href="/dashboard/portfolio" style={{ padding: '12px 28px', borderRadius: 100, background: 'linear-gradient(120deg, var(--cyan), #4ae0ff)', color: '#05070d', fontWeight: 700, textDecoration: 'none', boxShadow: '0 0 20px rgba(0,212,255,0.3)' }}>
          去发布我的作品 →
        </Link>
        <Link href="/workflows" style={{ padding: '12px 28px', borderRadius: 100, border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 600 }}>
          ← 返回全部工作流
        </Link>
      </div>
    </main>
  )
}