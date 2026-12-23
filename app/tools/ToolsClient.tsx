'use client'
import { useState } from 'react'
import Link from 'next/link'
import styles from './tools.module.css'

export default function ToolsClient({
  initialTools,
  initialWorkflows = [],
}: {
  initialTools: any[]
  initialWorkflows?: any[]
}) {
  const [tab, setTab] = useState<'tools' | 'workflows'>('tools')
  const [activeCat, setActiveCat] = useState('all')
  const [query, setQuery] = useState('')

  const filteredTools = initialTools.filter((t) => {
    const matchCat = activeCat === 'all' || t.category === activeCat
    const matchQuery = !query || t.name.toLowerCase().includes(query.toLowerCase()) || t.description?.includes(query)
    return matchCat && matchQuery
  })

  const categories = [
    { key: 'all', label: '全部' }, { key: 'text', label: '对话 / 文本' }, { key: 'image', label: '图像' },
    { key: 'video', label: '视频' }, { key: 'code', label: '编程 / Agent' }, { key: 'audio', label: '音频 / 音乐' }, { key: 'office', label: '办公 / 效率' }
  ]

  const workflows = initialWorkflows.map((w: any) => {
    const steps = Array.isArray(w.steps) ? w.steps : []
    const toolChain = Array.from(new Set(steps.map((s: any) => s?.tool_name).filter(Boolean)))
    return { ...w, toolChain }
  })

  return (
    <>
      {/* 顶部切换：工具清单 / 组合工作流 */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 24, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => setTab('tools')}
          style={{
            padding: '8px 20px', borderRadius: 100, fontSize: 14, cursor: 'pointer',
            border: `1px solid ${tab === 'tools' ? 'var(--cyan)' : 'var(--border-subtle)'}`,
            background: tab === 'tools' ? 'var(--cyan)' : 'transparent',
            color: tab === 'tools' ? '#05070d' : 'var(--text-secondary)',
            fontWeight: tab === 'tools' ? 'bold' : 'normal',
          }}
        >
          🛠️ 工具清单
        </button>
        <button
          type="button"
          onClick={() => setTab('workflows')}
          style={{
            padding: '8px 20px', borderRadius: 100, fontSize: 14, cursor: 'pointer',
            border: `1px solid ${tab === 'workflows' ? 'var(--cyan)' : 'var(--border-subtle)'}`,
            background: tab === 'workflows' ? 'var(--cyan)' : 'transparent',
            color: tab === 'workflows' ? '#05070d' : 'var(--text-secondary)',
            fontWeight: tab === 'workflows' ? 'bold' : 'normal',
          }}
        >
          🧭 组合工作流 ({workflows.length})
        </button>
      </div>

      {tab === 'tools' && (
        <>
          <div className={styles.toolbar}>
            <div className={styles.searchBox}>
              <span className={styles.searchIcon}>⌕</span>
              <input type="text" placeholder="搜索工具名称或描述..." value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <div className={styles.tabs}>
              {categories.map((cat) => (
                <button key={cat.key} className={`${styles.tab} ${activeCat === cat.key ? styles.tabActive : ''}`} onClick={() => setActiveCat(cat.key)}>
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.countLine}>显示 <b>{filteredTools.length}</b> 个工具</div>

          <div className={styles.grid}>
            {filteredTools.map((tool) => (
              <Link
                key={tool.id}
                href={`/tools/${tool.id}`}
                className="ui-card"
                style={{ textDecoration: 'none', color: 'inherit', display: 'flex', flexDirection: 'column' }}
              >
                <div className={styles.cardHead}>
                  <h3 className={styles.cardName}>{tool.name}</h3>
                  <span className={`${styles.badge} ${tool.pricing === 'free' ? styles.badgeFree : tool.pricing === 'paid' ? styles.badgePaid : styles.badgeOss}`}>
                    {tool.pricing}
                  </span>
                </div>
                <p className={styles.cardDesc} style={{ flex: 1 }}>{tool.description}</p>

                {tool.tags && tool.tags.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '16px' }} onClick={(e) => e.preventDefault()}>
                    {tool.tags.map((tag: string) => (
                      <Link
                        key={tag}
                        href={`/search?q=${encodeURIComponent(tag)}`}
                        style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '100px', background: 'rgba(255,255,255,0.05)', color: 'var(--text-dim)', textDecoration: 'none', border: '1px solid var(--border-subtle)', transition: '0.2s' }}
                      >
                        # {tag}
                      </Link>
                    ))}
                  </div>
                )}
              </Link>
            ))}
          </div>
          {filteredTools.length === 0 && <div className={styles.empty}>没有匹配的工具。</div>}
        </>
      )}

      {tab === 'workflows' && (
        <>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
            不是学单个工具，而是跟着步骤把工具串起来，做出可验证的交付物。
            <Link href="/workflows" style={{ color: 'var(--cyan)', marginLeft: 8, textDecoration: 'none' }}>
              查看独立工作流页 →
            </Link>
          </p>

          {workflows.length === 0 ? (
            <div className="ui-card" style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-dim)' }}>
              暂无已发布的工作流。
            </div>
          ) : (
            <div className="ui-grid-3">
              {workflows.map((w: any) => (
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
                  <h3 style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8, lineHeight: 1.4 }}>
                    {w.title}
                  </h3>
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
        </>
      )}
    </>
  )
}