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

  if (!course) {
    notFound()
  }

  // 3. 权限拦截逻辑
  if (course.access_level !== 'public' && !user) {
    // 需要登录但未登录，打回详情页
    redirect(`/modules/${courseId}`)
  }
  
  // （进阶课 advanced 和内部课 private 的拦截，目前暂时只做登录拦截，
  // 如果后续要接入“发作品解锁”或“角色判断”，在下方继续加 if 即可）
  if (course.access_level === 'private') {
    // 只有管理员能看的课，可以在这里校验 user.role，目前简单拦截
    // redirect('/modules') 
  }

  return (
    <LearnClient 
      key={`${courseId}-${initialChapter}-${initialLesson}`} 
      courseId={courseId} 
      course={course} 
      initialChapter={initialChapter}
      initialLesson={initialLesson}
    />
  )
}