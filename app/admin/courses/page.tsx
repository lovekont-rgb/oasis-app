import { createClient } from '@/lib/supabase/server'
import CoursesClient from './CoursesClient'

export const instant = false

export default async function AdminCoursesPage() {
  const supabase = await createClient()
  const { data: courses } = await supabase.from('courses').select('*').order('id')
  // 👇 查出所有大模块，传给前端
  const { data: groups } = await supabase.from('course_groups').select('*').order('sort_order')
  
  return (
    <div>
      <h1 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '8px', color: 'var(--text-primary)' }}>课程与资源管理</h1>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '32px' }}>发布课程，支持视频、文档与图文专栏。</p>
      <CoursesClient initialCourses={courses || []} groups={groups || []} />
    </div>
  )
}