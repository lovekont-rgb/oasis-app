import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'

export const instant = false

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  
  const { data: group } = await supabase.from('course_groups').select('*').eq('id', id).single()
  if (!group) notFound()

  const { data: courses } = await supabase.from('courses').select('*').eq('group_id', id).order('id')

  const renderAccessTag = (level: string) => {
    if (level === 'logged_in') return <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '100px', border: '1px solid var(--cyan)', color: 'var(--cyan)', background: 'rgba(0, 212, 255, 0.05)' }}>普通用户课</span>
    if (level === 'advanced') return <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '100px', border: '1px solid var(--violet)', color: 'var(--violet)', background: 'rgba(123, 97, 255, 0.05)' }}>进阶课</span>
    if (level === 'private') return <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '100px', border: '1px solid var(--warn)', color: 'var(--warn)', background: 'rgba(255, 180, 60, 0.05)' }}>内部课</span>
    return <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '100px', border: '1px solid var(--green)', color: 'var(--green)', background: 'rgba(60, 220, 140, 0.05)' }}>公开课</span>
  }

  return (
    <main className="page-container">
      <div style={{ marginBottom: '24px', fontSize: '14px', color: 'var(--text-secondary)' }}>
        <Link href="/modules" style={{ color: 'var(--cyan)' }}>课程模块</Link> / {group.name}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '40px' }}>
        <div style={{ width: 72, height: 72, borderRadius: 16, background: 'rgba(0,212,255,0.1)', display: 'grid', placeItems: 'center', color: 'var(--cyan)', fontSize: '36px' }}>{group.icon}</div>
        <div>
          <h1 className="ui-title" style={{ marginBottom: '8px' }}>{group.name}</h1>
          <p className="ui-subtitle" style={{ margin: 0 }}>{group.description}</p>
        </div>
      </div>

      <div className="ui-grid-2">
        {courses?.map((course) => (
          <Link key={course.id} href={`/modules/${course.id}`} className="ui-card" style={{ display: 'flex', flexDirection: 'column', textDecoration: 'none' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <h2 style={{ margin: 0, fontSize: '1.3rem' }}>{course.title}</h2>
              {renderAccessTag(course.access_level || 'public')}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-dim)', marginBottom: '12px' }}>{course.meta}</div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', lineHeight: 1.6, marginBottom: '24px' }}>{course.description}</p>
            <div style={{ marginTop: 'auto', color: 'var(--cyan)', fontSize: '13px' }}>查看课程详情 →</div>
          </Link>
        ))}
        {courses?.length === 0 && <p style={{ color: 'var(--text-dim)' }}>该模块下暂无课程，敬请期待。</p>}
      </div>
    </main>
  )
}