'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth/require-admin'

export async function replyMessage(id: number, replyText: string) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: '无权限操作' }

  const supabase = await createClient()

  const { data: message } = await supabase
    .from('contact_messages')
    .select('contact, name')
    .eq('id', id)
    .single()

  const { error } = await supabase
    .from('contact_messages')
    .update({ reply: replyText, status: 'replied' })
    .eq('id', id)

  if (error) return { success: false, error: error.message }

  // 留言的 contact 是邮箱时，尝试匹配已注册用户并通知
  const email = message?.contact?.trim()
  if (email && email.includes('@')) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('email', email)
      .maybeSingle()

    if (profile?.id) {
      try {
        await supabase.rpc('notify_user', {
          p_user_id: profile.id,
          p_type: 'reply',
          p_sub_type: 'message_replied',
          p_title: '你的留言收到回复',
          p_content: replyText.slice(0, 80),
          p_link: '/contact',
          p_actor_id: admin.userId,
        })
      } catch {
        // 通知失败不影响回复
      }
    }
  }

  revalidatePath('/admin/messages')
  return { success: true }
}

export async function toggleHideMessage(id: number, currentStatus: string) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: '无权限操作' }

  const supabase = await createClient()
  const newStatus = currentStatus === 'hidden' ? 'pending' : 'hidden'
  await supabase.from('contact_messages').update({ status: newStatus }).eq('id', id)
  revalidatePath('/admin/messages')
  return { success: true }
}

export async function deleteMessage(formData: FormData): Promise<void> {
  const admin = await requireAdmin()
  if (!admin.ok) throw new Error('无权限操作')

  const id = Number(formData.get('id'))
  const supabase = await createClient()
  await supabase.from('contact_messages').delete().eq('id', id)
  revalidatePath('/admin/messages')
}