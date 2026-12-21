'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth/require-admin'

export async function addPrompt(formData: FormData): Promise<void> {
  const admin = await requireAdmin()
  if (!admin.ok) throw new Error('无权限操作')

  const supabase = await createClient()

  const title = formData.get('title') as string
  const category = formData.get('category') as string
  const model = formData.get('model') as string
  const content = formData.get('content') as string

  const { error } = await supabase.from('prompts').insert({
    title, category, model, content
  })

  if (error) {
    console.error(error)
    throw new Error(error.message)
  }

  revalidatePath('/dashboard/prompts')
  revalidatePath('/prompts')
}

export async function deletePrompt(id: number): Promise<void> {
  const admin = await requireAdmin()
  if (!admin.ok) throw new Error('无权限操作')

  const supabase = await createClient()
  const { error } = await supabase.from('prompts').delete().eq('id', id)

  if (error) throw new Error(error.message)

  revalidatePath('/dashboard/prompts')
  revalidatePath('/prompts')
}

export async function deletePromptAction(formData: FormData): Promise<void> {
  const id = Number(formData.get('id'))
  if (id) {
    await deletePrompt(id)
  }
}