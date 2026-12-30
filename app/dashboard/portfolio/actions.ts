'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

function cleanPortfolioPayload(data: any) {
  return {
    title: String(data?.title ?? '').trim(),
    category: String(data?.category ?? '作品集').trim() || '作品集',
    content: String(data?.content ?? '').trim(),
    file_url: String(data?.file_url ?? '').trim(),
    file_type: String(data?.file_type ?? '').trim(),
    project_id: data?.project_id ? Number(data.project_id) : null,
    is_public: data?.is_public !== false,
    cover_url: data?.cover_url ? String(data.cover_url) : null,
  }
}

export async function createMyPortfolio(data: any) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return { success: false, error: '未登录' }

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_muted, is_banned, username')
    .eq('id', user.id)
    .single()

  if (profile?.is_muted || profile?.is_banned) {
    return { success: false, error: '您的账号已被禁言或封禁。' }
  }

  const payload = cleanPortfolioPayload(data)
  if (!payload.title || !payload.file_url) {
    return { success: false, error: '请填写标题并上传文件' }
  }

  const { data: inserted, error } = await supabase
    .from('portfolios')
    .insert({
      ...payload,
      user_id: user.id,
      author_name: profile?.username || user.email?.split('@')[0] || '匿名用户',
      status: 'pending',
      approved_at: null,
    })
    .select('id')
    .single()

  if (error) return { success: false, error: error.message }

  try {
    await supabase.rpc('notify_admins', {
      p_type: 'pending_portfolio',
      p_content: `作品：${payload.title || '未命名'}`,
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

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_muted, is_banned')
    .eq('id', user.id)
    .single()

  if (profile?.is_muted || profile?.is_banned) {
    return { success: false, error: '您的账号已被禁言或封禁。' }
  }

  const payload = cleanPortfolioPayload(data)
  if (!payload.title || !payload.file_url) {
    return { success: false, error: '请填写标题并上传文件' }
  }

  const { error } = await supabase
    .from('portfolios')
    .update({
      ...payload,
      status: 'pending',
      reject_reason: null,
      approved_at: null,
    })
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return { success: false, error: error.message }

  try {
    await supabase.rpc('notify_admins', {
      p_type: 'pending_portfolio',
      p_content: `作品（修改）：${payload.title || '未命名'}`,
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