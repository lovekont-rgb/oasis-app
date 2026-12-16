import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'

export const instant = false

export default async function ModulesPage() {
  const supabase = await createClient()

  const { data: groups, error } = await supabase.from('course_groups').select('*').order('sort_order')
  // 只统计审核通过的课程
  const { data: courses } = await supabase
    .from('courses')
    .select('id, group_id')
    .eq('status', 'approved')

  if (error) {
    return <div style={{ padding: 40 }}>读取数据失败：{error.message}</div>
  }

  return (
    <main className="page-container">
      <div className="ui-badge"><span className="ui-badge-dot"></span>COURSE MODULES</div>
      <h1 className="ui-title">
        按能力组织， <span className="ui-title-gradient">不按工具堆砌</span>
      </h1>
      <p className="ui-subtitle">
        精选 12 个核心能力模块，涵盖从提示词工程到 AI 智能体自动化的完整链路。
      </p>

      <div className="ui-grid-3" style={{ marginTop: '48px' }}>
        {groups?.map((group, index) => {
          const count = courses?.filter(c => c.group_id === group.id).length || 0

          return (
            <Link
              key={group.id}
              href={`/modules/group/${group.id}`}
              className="ui-card"
              style={{ padding: '32px', display: 'flex', flexDirection: 'column', textDecoration: 'none', position: 'relative', overflow: 'hidden' }}
            >
              <div style={{ position: 'absolute', right: '-10px', bottom: '-15px', fontSize: '120px', fontWeight: 900, fontFamily: 'Orbitron, sans-serif', color: 'rgba(255, 255, 255, 0.02)', lineHeight: 1, pointerEvents: 'none' }}>
                {String(index + 1).padStart(2, '0')}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px', zIndex: 1 }}>
                <div style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(0, 212, 255, 0.08)', display: 'grid', placeItems: 'center', color: 'var(--cyan)', fontSize: '22px', border: '1px solid rgba(0,212,255,0.2)' }}>
                  {group.icon}
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-primary)', fontWeight: 800 }}>
                    {group.name}
                  </h2>
                  <div style={{ fontSize: '11px', color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif', marginTop: '4px', letterSpacing: '0.1em' }}>
                    MODULE {String(index + 1).padStart(2, '0')}
                  </div>
                </div>
              </div>

              <p style={{ color: 'var(--text-secondary)', fontSize: '13px', lineHeight: 1.6, marginBottom: '32px', flex: 1, zIndex: 1 }}>
                {group.description}
              </p>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-subtle)', paddingTop: '16px', zIndex: 1 }}>
                <span style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
                  包含 <b style={{ color: 'var(--text-primary)', fontSize: '14px' }}>{count}</b> 门课程
                </span>
                <span style={{ color: 'var(--cyan)', fontSize: '13px', fontWeight: 'bold' }}>
                  进入模块 →
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    </main>
  )
}