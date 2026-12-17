import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { computeAuthorCourseStats } from '@/lib/course-stats'
import CoursesClient from './CoursesClient'

export const instant = false

export default async function MyCoursesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: courses } = await supabase
    .from('courses')
    .select('*')
    .eq('author_id', user.id)
    .order('updated_at', { ascending: false })

  const ids = (courses || []).map(c => c.id)
  let revisions: any[] = []
  if (ids.length > 0) {
    const { data } = await supabase
      .from('course_revisions')
      .select('*')
      .in('course_id', ids)
      .in('status', ['draft', 'pending', 'rejected'])
      .order('created_at', { ascending: false })
    revisions = data || []
  }

  const { statsMap } = await computeAuthorCourseStats(user.id)

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32, gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)' }}>我的课程</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 8 }}>上传自制课程，审核通过后在前台展示；已发布课程可查看学习统计。</p>
        </div>
        <a href="/dashboard/courses/new" style={{ padding: '10px 20px', borderRadius: 100, background: 'var(--cyan)', color: '#05070d', fontWeight: 700, textDecoration: 'none' }}>+ 新建课程</a>
      </div>
      <CoursesClient initialCourses={courses || []} initialRevisions={revisions} statsMap={statsMap} />
    </div>
  )
}