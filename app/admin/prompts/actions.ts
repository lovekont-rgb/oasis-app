'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'

export async function saveBaseTemplate(data: {
  id?: number
  title: string
  category: string
  model: string
  content: string
}) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: admin.error }

  const title = String(data.title || '').trim()
  const category = String(data.category || '').trim() || '基础模板'
  const model = String(data.model || '').trim()
  const content = String(data.content || '').trim()

  if (!title || !content) {
    return { success: false, error: '标题和提示词内容不能为空' }
  }

  const supabase = await createClient()

  const payload = {
    title,
    category,
    model,
    content,
    tags: [category, '旧基础模板'],
  }

  if (data.id) {
    const { error } = await supabase
      .from('prompt_library')
      .update(payload)
      .eq('id', data.id)

    if (error) return { success: false, error: error.message }
  } else {
    const { error } = await supabase
      .from('prompt_library')
      .insert(payload)

    if (error) return { success: false, error: error.message }
  }

  revalidatePath('/admin/prompts')
  revalidatePath('/admin/prompt-library')
  revalidatePath('/prompt-library')
  revalidatePath('/prompts')
  revalidatePath('/community')

  return { success: true }
}

export async function deleteBaseTemplate(id: number) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: admin.error }

  const supabase = await createClient()

  const { error } = await supabase
    .from('prompt_library')
    .delete()
    .eq('id', id)
    .contains('tags', ['旧基础模板'])

  if (error) return { success: false, error: error.message }

  revalidatePath('/admin/prompts')
  revalidatePath('/admin/prompt-library')
  revalidatePath('/prompt-library')
  revalidatePath('/prompts')
  revalidatePath('/community')

  return { success: true }
}