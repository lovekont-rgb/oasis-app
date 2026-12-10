'use server'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function toggleInteraction(promptId: number, type: 'like' | 'collect') {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: '请先登录' }

  const { data: existing } = await supabase
    .from('prompt_interactions')
    .select('id')
    .eq('prompt_id', promptId)
    .eq('user_id', user.id)
    .eq('type', type)
    .maybeSingle()

  if (existing) {
    await supabase.from('prompt_interactions').delete().eq('id', existing.id)
  } else {
    await supabase.from('prompt_interactions').insert({
      prompt_id: promptId,
      user_id: user.id,
      type
    })
  }
  revalidatePath('/prompt-library')
  return { success: true }
}