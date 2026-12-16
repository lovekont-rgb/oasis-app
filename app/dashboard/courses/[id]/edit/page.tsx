import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import CourseForm from '../../CourseForm'

export const instant = false

export default async function EditCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const courseId = Number(id)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: course } = await supabase
    .from('courses')
    .select('*')
    .eq('id', courseId)
    .eq('author_id', user.id)
    .single()
  if (!course) notFound()

  let revision: any = null
  if (course.status === 'approved') {
    const { data } = await supabase
      .from('course_revisions')
      .select('*')
      .eq('course_id', courseId)
      .in('status', ['draft', 'pending', 'rejected'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    revision = data
  }

  if (course.status === 'pending' || revision?.status === 'pending') {
    return (
      <div className="ui-card" style={{ padding: 40, textAlign: 'center' }}>
        <h2 style={{ fontSize: 20, marginBottom: 12 }}>审核中，暂不能编辑</h2>
        <p style={{ color: 'var(--text-secondary)' }}>请等待管理员审核完成后再修改。</p>
      </div>
    )
  }

  const { data: groups } = await supabase.from('course_groups').select('*').order('sort_order')
  const initialCourse = revision ? { ...course, ...revision, id: course.id } : course

  return (
    <div>
      <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 24, color: 'var(--text-primary)' }}>
        {course.status === 'approved' ? '修改已发布课程' : '编辑课程'}
      </h1>
      {course.status === 'approved' && (
        <p style={{ color: 'var(--warn)', fontSize: 13, marginBottom: 16 }}>
          修改期间，前台继续展示旧版本；新版本审核通过后才会替换。
        </p>
      )}
      <CourseForm
        userId={user.id}
        groups={groups || []}
        courseId={course.id}
        revisionId={revision?.id}
        initialCourse={initialCourse}
      />
    </div>
  )
}