import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import styles from '../../modules.module.css' // 👈 引入原版好看的样式

export const instant = false

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  
  const { data: group } = await supabase.from('course_groups').select('*').eq('id', id).single()
  if (!group) notFound()

  const { data: courses } = await supabase.from('courses').select('*').eq('group_id', id).order('id')

  const renderAccessTag = (level: string) => {
    if (level === 'logged_in') return <span style={{ fontSize: '11px', padding: '2px 10px', borderRadius: '100px', border: '1px solid var(--cyan)', color: 'var(--cyan)', background: 'rgba(0, 212, 255, 0.05)', fontWeight: 600 }}>普通用户课</span>
    if (level === 'advanced') return <span style={{ fontSize: '11px', padding: '2px 10px', borderRadius: '100px', border: '1px solid var(--violet)', color: 'var(--violet)', background: 'rgba(123, 97, 255, 0.05)', fontWeight: 600 }}>进阶课</span>
    if (level === 'private') return <span style={{ fontSize: '11px', padding: '2px 10px', borderRadius: '100px', border: '1px solid var(--warn)', color: 'var(--warn)', background: 'rgba(255, 180, 60, 0.05)', fontWeight: 600 }}>内部课</span>
    return <span style={{ fontSize: '11px', padding: '2px 10px', borderRadius: '100px', border: '1px solid var(--green)', color: 'var(--green)', background: 'rgba(60, 220, 140, 0.05)', fontWeight: 600 }}>公开课</span>
  }

  return (
    <main className="page-container">
      <div style={{ marginBottom: '24px', fontSize: '14px', color: 'var(--text-secondary)' }}>
        <Link href="/modules" style={{ color: 'var(--cyan)' }}>课程模块</Link> / {group.name}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '40px' }}>
        <div style={{ width: 72, height: 72, borderRadius: 16, background: 'rgba(0,212,255,0.1)', display: 'grid', placeItems: 'center', color: 'var(--cyan)', fontSize: '36px', border: '1px solid rgba(0,212,255,0.3)' }}>{group.icon}</div>
        <div>
          <h1 className="ui-title" style={{ marginBottom: '8px' }}>{group.name}</h1>
          <p className="ui-subtitle" style={{ margin: 0 }}>{group.description}</p>
        </div>
      </div>

      <div className="ui-grid-2">
        {courses?.map((mod) => (
          <Link key={mod.id} href={`/modules/${mod.id}`} className="ui-card" style={{ display: 'flex', flexDirection: 'column', textDecoration: 'none' }}>
            
            {/* 头部：标题 + 权限标签 + 原版图标 */}
            <div className={styles.cardTop}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0 }}>{mod.title}</h2>
                {renderAccessTag(mod.access_level || 'public')}
              </div>
              <div className={styles.iconBox}>{mod.icon}</div>
            </div>
            
            <div className={styles.meta}>{mod.meta}</div>
            <p className={styles.desc}>{mod.description}</p>
            
            {/* 原版大纲列表 */}
            <ul className={styles.syllabus}>
              {mod.syllabus?.map((item: string, i: number) => (
                <li key={i}>
                  <span className={styles.number}>{String(i + 1).padStart(2, '0')}</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            
            {/* 原版先修要求 */}
            <div className={styles.prereq}>先修：<b>{mod.prereq}</b></div>
            
            {/* 原版标签 */}
            <div className={styles.chips}>
              {mod.chips?.map((chip: string, i: number) => (
                <span key={i} className={styles.chip}>{chip}</span>
              ))}
            </div>
          </Link>
        ))}
        {courses?.length === 0 && <p style={{ color: 'var(--text-dim)', marginTop: '20px' }}>该模块下暂无课程，敬请期待。</p>}
      </div>
    </main>
  )
}