import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import CourseForm from '../CourseForm'

export const instant = false

export default async function NewCoursePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: groups } = await supabase.from('course_groups').select('*').order('sort_order')
  return (
    <div>
      <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 24, color: 'var(--text-primary)' }}>上传自制课程</h1>
      <CourseForm userId={user.id} groups={groups || []} />
    </div>
  )
}