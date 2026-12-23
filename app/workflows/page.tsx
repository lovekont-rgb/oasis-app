import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'

export const instant = false

export default async function WorkflowsPage() {
  const supabase = await createClient()
  const { data: workflows } = await supabase
    .from('workflows')
    .select('id, title, summary, deliverable, difficulty, estimated_time, cover_icon, tags, steps')
    .eq('status', 'published')
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })

  const list = (workflows || []).map((w: any) => {
    const steps = Array.isArray(w.steps) ? w.steps : []
    const toolChain = Array.from(new Set(steps.map((s: any) => s?.tool_name).filter(Boolean)))
    return { ...w, toolChain }
  })

  return (
    <main className="page-container">
      <div className="ui-badge"><span className="ui-badge-dot"></span>WORKFLOWS · 组合工作流</div>
      <h1 className="ui-title">
        把工具串起来，做成一个 <span className="ui-title-gradient">能交付的流程</span>
      </h1>
      <p className="ui-subtitle">
        不是学单个工具，而是跟着步骤做出成片、方案或作品。每个工作流都写清楚：用哪些工具、每一步做什么、交付物是什么。
      </p>

      {list.length === 0 ? (
        <div className="ui-card" style={{ textAlign: 'center', padding: '80px 20px', borderStyle: 'dashed' }}>
          <div style={{ fontSize: 44, marginBottom: 12 }}>🎬</div>
          <p style={{ color: 'var(--text-secondary)' }}>工作流正在准备中，稍后再来看看。</p>
        </div>
      ) : (
        <div className="ui-grid-3">
          {list.map((w: any) => (
            <Link
              key={w.id}
              href={`/workflows/${w.id}`}
              className="ui-card"
              style={{ textDecoration: 'none', display: 'flex', flexDirection: 'column', height: '100%' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: 28 }}>{w.cover_icon || '🎬'}</span>
                <span style={{ fontSize: 11, padding: '3px 10px', borderRadius: 100, border: '1px solid rgba(0,212,255,0.3)', color: 'var(--cyan)', background: 'rgba(0,212,255,0.05)', fontFamily: 'Orbitron, monospace' }}>
                  {w.difficulty || '入门'}
                </span>
              </div>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8, lineHeight: 1.4 }}>
                {w.title}
              </h2>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: 14, flex: 1 }}>
                {w.summary || '从 0 到 1 的实战流程'}
              </p>

              {w.toolChain.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginBottom: 14 }}>
                  {w.toolChain.map((t: string, i: number) => (
                    <span key={t} style={{ display: 'flex', alignItems: 'center' }}>
                      {i > 0 && <span style={{ color: 'var(--text-dim)', fontSize: 12, margin: '0 2px' }}>→</span>}
                      <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 100, background: 'rgba(123,97,255,0.1)', border: '1px solid rgba(123,97,255,0.3)', color: 'var(--violet)' }}>
                        {t}
                      </span>
                    </span>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--text-dim)', borderTop: '1px dashed var(--border-subtle)', paddingTop: 12, marginBottom: 10 }}>
                <span>交付：{w.deliverable || '可验证成果'}</span>
                {w.estimated_time && <span>⏱ {w.estimated_time}</span>}
              </div>
              <div style={{ fontSize: 13, color: 'var(--cyan)', fontWeight: 600 }}>
                查看完整流程 →
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  )
}