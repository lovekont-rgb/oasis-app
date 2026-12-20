'use server'
import { isOwnerEmail } from '@/lib/auth/constants'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function markLessonComplete(courseId: number, lessonTitle: string, studyMinutes: number = 0) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return { success: false, error: '请先登录' }

  const { data: course } = await supabase
    .from('courses')
    .select('id, status, access_level, chapters')
    .eq('id', courseId)
    .single()

  if (!course || course.status !== 'approved') {
    return { success: false, error: '课程未发布，无法记录进度' }
  }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  const isAdmin = profile?.role === 'admin' || isOwnerEmail(user.email)

  if (course.access_level === 'private' && !isAdmin) {
    return { success: false, error: '内部课程仅管理员可学习' }
  }

  if (course.access_level === 'advanced' && !isAdmin) {
    const { data: accessData, error: accessErr } = await supabase.rpc('sync_advanced_unlock', { p_user_id: user.id })
    if (accessErr || !accessData?.allowed) {
      return { success: false, error: accessData?.message || '请先解锁进阶课，或权限已过期' }
    }
  }

  let finalMinutes = Number(studyMinutes) || 0
  if (!finalMinutes && Array.isArray(course.chapters)) {
    for (const ch of course.chapters) {
      for (const l of (ch.lessons || [])) {
        if (l.title === lessonTitle) {
          finalMinutes = Number(l.duration_minutes || 0) || 0
          break
        }
      }
    }
  }

  const { error } = await supabase.from('learning_progress').insert({
    user_id: user.id,
    course_id: courseId,
    lesson_title: lessonTitle,
    study_minutes: finalMinutes,
  })

  if (error && error.code === '23505') {
    if (finalMinutes > 0) {
      await supabase
        .from('learning_progress')
        .update({ study_minutes: finalMinutes })
        .eq('user_id', user.id)
        .eq('course_id', courseId)
        .eq('lesson_title', lessonTitle)
        .eq('study_minutes', 0)
    }
  } else if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath(`/learn/${courseId}`)
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/learning')
  revalidatePath('/dashboard/advanced')
  return { success: true }
}