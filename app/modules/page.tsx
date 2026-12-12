import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'

export const instant = false

export default async function ModulesPage() {
  const supabase = await createClient()
  
  // 查询所有大模块
  const { data: groups } = await supabase.from('course_groups').select('*').order('sort_order')
  // 查询所有课程用于统计
  const { data: courses } = await supabase.from('courses').select('id, group_id')

  return (
    <main className="page-container">
      <div className="ui-badge"><span className="ui-badge-dot"></span>COURSE MODULES</div>
      <h1 className="ui-title">
        按能力组织， <span className="ui-title-gradient">不按工具堆砌</span>
      </h1>
      <p className="ui-subtitle">选择你的能力提升方向，进入对应的课程模块。</p>

      <div className="ui-grid-2" style={{ marginTop: '40px' }}>
        {groups?.map((group) => {
          const count = courses?.filter(c => c.group_id === group.id).length || 0
          // 如果为0，也可以展示，告诉用户即将上线
          return (
            <Link key={group.id} href={`/modules/group/${group.id}`} className="ui-card" style={{ padding: '32px', display: 'flex', flexDirection: 'column', textDecoration: 'none', position: 'relative' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' }}>
                <div style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(0,212,255,0.1)', display: 'grid', placeItems: 'center', color: 'var(--cyan)', fontSize: '24px' }}>{group.icon}</div>
                <h2 style={{ margin: 0, fontSize: '1.5rem', color: 'var(--text-primary)' }}>{group.name}</h2>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '14px', lineHeight: 1.6, marginBottom: '24px' }}>{group.description}</p>
              <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '13px', color: 'var(--cyan)' }}>共 {count} 门课程</span>
                <span style={{ color: 'var(--cyan)' }}>进入模块 →</span>
              </div>
            </Link>
          )
        })}
      </div>
    </main>
  )
}