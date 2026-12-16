'use server'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function markLessonComplete(courseId: number, lessonTitle: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return { success: false, error: '请先登录' }

  // 校验课程是否为审核通过状态
  const { data: course } = await supabase
    .from('courses')
    .select('status')
    .eq('id', courseId)
    .single()

  if (!course || course.status !== 'approved') {
    return { success: false, error: '课程未发布，无法记录进度' }
  }

  const { error } = await supabase.from('learning_progress').insert({
    user_id: user.id,
    course_id: courseId,
    lesson_title: lessonTitle
  })

  if (error && error.code !== '23505') {
    return { success: false, error: error.message }
  }

  revalidatePath(`/learn/${courseId}`)
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/learning')
  return { success: true }
}