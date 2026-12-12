import { createClient } from '@/lib/supabase/server'
import CourseGroupsClient from './CourseGroupsClient'

export const instant = false

export default async function AdminCourseGroupsPage() {
  const supabase = await createClient()
  const { data: groups } = await supabase.from('course_groups').select('*').order('sort_order')
  
  return (
    <div>
      <h1 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '8px', color: 'var(--text-primary)' }}>课程大模块管理</h1>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '32px' }}>管理前台“课程模块”大厅的 12 个分类。</p>
      <CourseGroupsClient initialGroups={groups || []} />
    </div>
  )
}