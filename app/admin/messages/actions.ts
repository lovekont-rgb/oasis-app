'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth/require-admin'

export async function replyMessage(id: number, replyText: string) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: '无权限操作' }

  const supabase = await createClient()
  const { error } = await supabase.from('contact_messages')
    .update({ reply: replyText, status: 'replied' })
    .eq('id', id)
    
  if (error) return { success: false, error: error.message }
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