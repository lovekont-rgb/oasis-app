'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function createMyPortfolio(data: any) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return { success: false, error: '未登录' }

  const { data: profile } = await supabase.from('profiles').select('is_muted').eq('id', user.id).single()
  if (profile?.is_muted) return { success: false, error: '您的账号已被禁言。' }

  const { data: inserted, error } = await supabase
    .from('portfolios')
    .insert({
      ...data,
      user_id: user.id,
      status: 'pending',
      approved_at: null,
      is_public: data.is_public !== false,
    })
    .select('id')
    .single()

  if (error) return { success: false, error: error.message }

  try {
    await supabase.rpc('notify_admins', {
      p_type: 'pending_portfolio',
      p_content: `作品：${data?.title || '未命名'}`,
      p_ref_id: inserted?.id ?? null,
    })
  } catch {}

  revalidatePath('/dashboard/portfolio')
  revalidatePath('/portfolio')
  revalidatePath('/admin/review')
  revalidatePath('/admin')
  return { success: true }
}

export async function updateMyPortfolio(id: number, data: any) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: '未登录' }

  const { error } = await supabase.from('portfolios')
    .update({
      ...data,
      status: 'pending',
      reject_reason: null,
      approved_at: null,
      is_public: data.is_public !== false,
    })
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return { success: false, error: error.message }

  try {
    await supabase.rpc('notify_admins', {
      p_type: 'pending_portfolio',
      p_content: `作品（修改）：${data?.title || '未命名'}`,
      p_ref_id: id,
    })
  } catch {}

  revalidatePath('/dashboard/portfolio')
  revalidatePath(`/portfolio/${id}`)
  revalidatePath('/portfolio')
  revalidatePath('/admin/review')
  revalidatePath('/admin')
  return { success: true }
}

export async function deleteMyPortfolio(id: number) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: '未登录' }

  const { data: item } = await supabase
    .from('portfolios')
    .select('title')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  const { error } = await supabase.from('portfolios').delete().eq('id', id).eq('user_id', user.id)
  if (error) return { success: false, error: error.message }

  try {
    await supabase.rpc('clear_pending_review_notifications', {
      p_sub_type: 'pending_portfolio',
      p_ref_id: id,
      p_title: item?.title || null,
    })
  } catch {}

  revalidatePath('/dashboard/portfolio')
  revalidatePath('/portfolio')
  revalidatePath('/admin/review')
  revalidatePath('/admin')
  return { success: true }
}