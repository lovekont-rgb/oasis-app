import { createClient } from '@/lib/supabase/server'
import LearnClient from './LearnClient'
import { notFound, redirect } from 'next/navigation'

export const instant = false

export default async function LearnPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>,
  searchParams: Promise<{ c?: string, l?: string }>
}) {
  const resolvedParams = await params
  const resolvedSearchParams = await searchParams
  const courseId = resolvedParams.id

  const initialChapter = resolvedSearchParams.c ? parseInt(resolvedSearchParams.c) : 0
  const initialLesson = resolvedSearchParams.l ? parseInt(resolvedSearchParams.l) : 0

  const supabase = await createClient()

  // 1. 获取用户信息
  const { data: { user } } = await supabase.auth.getUser()

  // 2. 获取课程
  const { data: course } = await supabase.from('courses').select('*').eq('id', courseId).single()

  if (!course) notFound()

  // 只有审核通过的课程才能进入学习页
  if (course.status !== 'approved') {
    notFound()
  }

  // 3. 权限拦截
  if (course.access_level !== 'public' && !user) {
    redirect(`/modules/${courseId}`)
  }

  // 4. 传入真实用户ID给客户端，用于读取学习进度
  return (
    <LearnClient
      key={`${courseId}-${initialChapter}-${initialLesson}`}
      courseId={courseId}
      course={course}
      userId={user?.id || ''}
      initialChapter={initialChapter}
      initialLesson={initialLesson}
    />
  )
}