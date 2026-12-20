import { isOwnerEmail } from '@/lib/auth/constants'
import { createClient } from '@/lib/supabase/server'
import LearnClient from './LearnClient'
import { notFound, redirect } from 'next/navigation'
import { getAdvancedAccess } from '@/lib/advanced-access'

export const instant = false

export default async function LearnPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ c?: string; l?: string }>
}) {
  const resolvedParams = await params
  const resolvedSearchParams = await searchParams
  const courseId = resolvedParams.id

  const initialChapter = resolvedSearchParams.c ? parseInt(resolvedSearchParams.c) : 0
  const initialLesson = resolvedSearchParams.l ? parseInt(resolvedSearchParams.l) : 0

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: course } = await supabase.from('courses').select('*').eq('id', courseId).single()
  if (!course) notFound()
  if (course.status !== 'approved') notFound()

  let isAdmin = false
  if (user) {
    const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
    isAdmin = profile?.role === 'admin' || isOwnerEmail(user.email)
  }

  if (course.access_level === 'private' && !isAdmin) {
    redirect(`/modules/${courseId}`)
  }

  if (course.access_level === 'logged_in' && !user) {
    redirect('/login')
  }

  if (course.access_level === 'advanced' && !isAdmin) {
    if (!user) redirect('/login')
    const access = await getAdvancedAccess(user.id)
    if (!access.allowed) {
      redirect(`/modules/${courseId}`)
    }
  }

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