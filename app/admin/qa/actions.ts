'use server'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth/require-admin'

export async function replyQuestion(id: number, replyText: string) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: '无权限操作' }

  const supabase = await createClient()

  if (replyText.length > 1000) {
    return { success: false, error: '回复内容最多 1000 个字' }
  }

  const { data: question } = await supabase
    .from('community_questions')
    .select('user_id, title')
    .eq('id', id)
    .single()

  const { error } = await supabase
    .from('community_questions')
    .update({ admin_reply: replyText })
    .eq('id', id)

  if (error) return { success: false, error: error.message }

  if (question?.user_id) {
    try {
      await supabase.rpc('notify_user', {
        p_user_id: question.user_id,
        p_type: 'reply',
        p_sub_type: 'question_replied',
        p_title: '你的提问收到官方回复',
        p_content: replyText.slice(0, 80),
        p_link: `/community/qa#q-${id}`,
        p_actor_id: admin.userId,
      })
    } catch {
      // 通知失败不影响回复
    }
  }

  revalidatePath('/admin/qa')
  revalidatePath('/admin/review')
  revalidatePath('/community/qa')
  revalidatePath('/dashboard/qa')

  return { success: true }
}

export async function deleteQuestionAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin()
  if (!admin.ok) throw new Error('无权限操作')

  const id = Number(formData.get('id'))
  const supabase = await createClient()
  await supabase.from('community_questions').delete().eq('id', id)
  revalidatePath('/admin/qa')
  revalidatePath('/community/qa')
  revalidatePath('/admin/review')
}