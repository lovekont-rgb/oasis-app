import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'

export const instant = false

export default async function ToolDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: tool } = await supabase.from('tools').select('*').eq('id', id).single()
  if (!tool) notFound()

  const [{ data: relatedTools }, { data: workflowCandidates }] = await Promise.all([
    supabase
      .from('tools')
      .select('id, name, description, pricing, difficulty')
      .eq('category', tool.category)
      .neq('id', id)
      .limit(3),
    supabase
      .from('workflows')
      .select('id, title, summary, deliverable, difficulty, cover_icon, steps')
      .eq('status', 'published'),
  ])

  const relatedWorkflows = (workflowCandidates || [])
    .filter((w: any) =>
      Array.isArray(w.steps) &&
      w.steps.some((s: any) => {
        if (!s) return false
        if (s.tool_id != null && Number(s.tool_id) === Number(tool.id)) return true
        if (s.tool_name && s.tool_name === tool.name) return true
        return false
      })
    )
    .slice(0, 3)

  const catMap: Record<string, string> = {
    text: '文本生成', image: '图像生成', video: '视频生成',
    code: '代码开发', audio: '音频处理', office: '办公效率'
  }
  const pricingMap: Record<string, string> = {
    free: '🟢 免费', paid: '🟡 付费', oss: '🔵 开源'
  }

  const useCases = Array.isArray(tool.use_cases) ? tool.use_cases : []
  const steps = Array.isArray(tool.usage_steps) ? tool.usage_steps : []
  const tips = Array.isArray(tool.tips) ? tool.tips : []
  const platforms = Array.isArray(tool.platforms) ? tool.platforms : []
  const tags = Array.isArray(tool.tags) ? tool.tags : []
  const difficulty = tool.difficulty || '入门'

  return (
    <main className="page-container" style={{ paddingTop: '40px', minHeight: '100vh' }}>

      <div style={{ marginBottom: '24px', fontSize: '14px', color: 'var(--text-dim)' }}>
        <Link href="/tools" style={{ color: 'var(--text-dim)', textDecoration: 'none' }}>工具矩阵</Link>
        <span style={{ margin: '0 8px' }}>/</span>
        <span style={{ color: 'var(--cyan)' }}>{tool.name}</span>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '20px', marginBottom: '40px' }}>
        <div style={{ flex: 1, minWidth: '280px' }}>
          <h1 style={{
            fontSize: 'clamp(2rem, 5vw, 3rem)',
            fontWeight: '900',
            margin: '0 0 16px 0',
            color: 'var(--text-primary)',
            letterSpacing: '-0.02em',
            textShadow: '0 0 30px rgba(0, 212, 255, 0.1)'
          }}>
            {tool.name}
          </h1>
          <p style={{ fontSize: '1.1rem', color: 'var(--text-secondary)', margin: '0 0 20px 0', maxWidth: '700px', lineHeight: 1.6 }}>
            {tool.description || '探索该工具的无限可能。'}
          </p>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <span className="ui-badge" style={{ background: 'rgba(0, 212, 255, 0.1)', border: '1px solid var(--cyan)' }}>
              📁 {catMap[tool.category] || '未分类'}
            </span>
            <span className="ui-badge" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
              {pricingMap[tool.pricing] || '💰 价格未标明'}
            </span>
            <span className="ui-badge" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
              🎯 {difficulty}
            </span>
          </div>

          {tags.length > 0 && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '14px' }}>
              {tags.map((tag: string, i: number) => (
                <Link
                  key={i}
                  href={`/search?q=${encodeURIComponent(tag)}`}
                  style={{
                    fontSize: '12px',
                    padding: '4px 12px',
                    borderRadius: '100px',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-secondary)',
                    textDecoration: 'none',
                  }}
                >
                  # {tag}
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="tool-action-wrapper">
          {tool.website_url ? (
            <a href={tool.website_url} target="_blank" rel="noopener noreferrer" className="ui-button" style={{
              padding: '14px 32px', borderRadius: '100px', background: 'var(--cyan)', color: '#05070d',
              fontWeight: 'bold', textDecoration: 'none', display: 'inline-block', boxShadow: '0 0 20px rgba(0,212,255,0.3)',
              transition: 'transform 0.2s', cursor: 'pointer', width: '100%', textAlign: 'center'
            }}>
              🚀 立即访问官网 ↗
            </a>
          ) : (
            <span style={{
              padding: '14px 32px', borderRadius: '100px', background: 'rgba(255,255,255,0.05)',
              color: 'var(--text-dim)', border: '1px solid var(--border-subtle)',
              fontWeight: 'bold', display: 'inline-block', cursor: 'not-allowed', width: '100%', textAlign: 'center'
            }}>
              暂无直达链接
            </span>
          )}
        </div>
      </div>

      <div className="responsive-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>

          <div className="ui-card" style={{ padding: '32px' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '20px', color: 'var(--text-primary)' }}>📖 这个工具是什么</h2>
            {tool.full_description ? (
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>{tool.full_description}</p>
            ) : (
              <div style={{ padding: '20px', background: 'rgba(0,0,0,0.2)', borderRadius: '8px', borderLeft: '3px solid var(--text-dim)', color: 'var(--text-dim)', fontFamily: 'monospace' }}>
                &gt; 终端提示：该工具暂未提供详细说明书，建议直接访问官网探索。
              </div>
            )}
          </div>

          {useCases.length > 0 && (
            <div className="ui-card" style={{ padding: '32px' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '20px', color: 'var(--text-primary)' }}>🎯 适合做什么</h2>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                {useCases.map((item: string, i: number) => (
                  <span key={i} style={{ padding: '8px 16px', background: 'rgba(0,212,255,0.08)', color: 'var(--cyan)', border: '1px solid rgba(0,212,255,0.25)', borderRadius: '100px', fontSize: '14px' }}>
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          {steps.length > 0 && (
            <div className="ui-card" style={{ padding: '32px' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '20px', color: 'var(--text-primary)' }}>🧭 新手 3 分钟上手</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {steps.map((step: any, i: number) => (
                  <div key={i} style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
                    <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(0,212,255,0.1)', color: 'var(--cyan)', display: 'grid', placeItems: 'center', fontWeight: 'bold', border: '1px solid var(--cyan)', flexShrink: 0, fontFamily: 'Orbitron' }}>
                      {i + 1}
                    </div>
                    <div style={{ flex: 1 }}>
                      <h4 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 4px' }}>{step.title}</h4>
                      <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.7 }}>{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="ui-card" style={{ padding: '32px' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '20px', color: 'var(--text-primary)' }}>✨ 核心功能</h2>
            {tool.features && tool.features.length > 0 ? (
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                {tool.features.map((feature: string, i: number) => (
                  <span key={i} style={{ padding: '8px 16px', background: 'rgba(123,97,255,0.1)', color: 'var(--violet)', border: '1px solid rgba(123,97,255,0.3)', borderRadius: '100px', fontSize: '14px' }}>
                    {feature}
                  </span>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--text-dim)' }}>暂无具体功能列表</p>
            )}
          </div>

        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

          <div className="ui-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '16px', color: 'var(--text-primary)' }}>💵 价格说明</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', lineHeight: 1.6 }}>
              {tool.pricing === 'free' ? '该工具提供免费使用额度，可直接体验。' :
                tool.pricing === 'oss' ? '该工具完全开源，支持本地化部署与修改。' :
                  '该工具需付费订阅，建议前往官网查看最新定价方案。'}
            </p>
          </div>

          <div className="ui-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '16px', color: 'var(--text-primary)' }}>🌐 适用平台</h3>
            {platforms.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {platforms.map((p: string, i: number) => (
                  <span key={i} style={{ fontSize: '12px', padding: '4px 12px', borderRadius: '100px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
                    {p}
                  </span>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--text-secondary)', fontSize: '14px', lineHeight: 1.6 }}>
                网页版 / iOS / Android / 桌面端 (Windows/macOS)
              </p>
            )}
          </div>

          <div className="ui-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '16px', color: 'var(--text-primary)' }}>🔗 官方链接</h3>
            {tool.website_url ? (
              <a href={tool.website_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--cyan)', fontSize: '14px', wordBreak: 'break-all' }}>
                {tool.website_url.replace('https://', '')}
              </a>
            ) : (
              <p style={{ color: 'var(--text-dim)', fontSize: '14px' }}>暂未提供</p>
            )}
          </div>

          {tips.length > 0 && (
            <div className="ui-card" style={{ padding: '24px', borderColor: 'rgba(255,180,60,0.35)', background: 'rgba(255,180,60,0.04)' }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '16px', color: 'var(--warn)' }}>⚠️ 避坑提醒与使用技巧</h3>
              <ul style={{ color: 'var(--text-secondary)', fontSize: '13px', lineHeight: 1.8, paddingLeft: '18px', margin: 0 }}>
                {tips.map((tip: string, i: number) => (
                  <li key={i} style={{ marginBottom: '6px' }}>{tip}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="ui-card" style={{ padding: '24px', flex: 1 }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '16px', color: 'var(--text-primary)' }}>💡 品牌提示</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', lineHeight: 1.8 }}>
              工具是货架，不是清单。建议选定一个工具后，配合对应课程或项目实战，用交付物检验学习效果。
            </p>
            <Link href="/modules" style={{ display: 'inline-block', marginTop: '16px', fontSize: '13px', color: 'var(--cyan)', textDecoration: 'none' }}>
              去课程模块找配套课程 →
            </Link>
          </div>

        </div>
      </div>

      {relatedWorkflows.length > 0 && (
        <div style={{ marginTop: '80px', borderTop: '1px solid var(--border-subtle)', paddingTop: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '24px', color: 'var(--text-primary)' }}>🧭 包含本工具的实战工作流</h2>
          <div className="ui-grid-3">
            {relatedWorkflows.map((wf: any) => (
              <Link key={wf.id} href={`/workflows/${wf.id}`} style={{ textDecoration: 'none' }}>
                <div className="ui-card" style={{ padding: '24px', height: '100%', transition: 'all 0.3s' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span style={{ fontSize: 24 }}>{wf.cover_icon || '🎬'}</span>
                    <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 100, border: '1px solid rgba(0,212,255,0.3)', color: 'var(--cyan)' }}>
                      {wf.difficulty || '入门'}
                    </span>
                  </div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>{wf.title}</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '16px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {wf.summary || '组合工作流实战指南'}
                  </p>
                  <span style={{ fontSize: '12px', color: 'var(--cyan)' }}>查看完整流程 →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {relatedTools && relatedTools.length > 0 && (
        <div style={{ marginTop: '80px', borderTop: '1px solid var(--border-subtle)', paddingTop: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '24px', color: 'var(--text-primary)' }}>🔍 同类推荐工具</h2>
          <div className="ui-grid-3">
            {relatedTools.map((rt) => (
              <Link key={rt.id} href={`/tools/${rt.id}`} style={{ textDecoration: 'none' }}>
                <div className="ui-card" style={{ padding: '24px', height: '100%', transition: 'all 0.3s' }}>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>{rt.name}</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '16px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {rt.description || '暂无简介'}
                  </p>
                  <span style={{ fontSize: '12px', color: 'var(--cyan)' }}>查看详情 →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </main>
  )
}