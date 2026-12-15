'use server'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'

export async function submitQuestion(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: '请先登录' }

  const { data: profile } = await supabase.from('profiles').select('is_muted').eq('id', user.id).single()
  if (profile?.is_muted) return { success: false, error: '您的账号已被禁言。' }

  const title = formData.get('title') as string
  const content = formData.get('content') as string
  const userName = formData.get('user_name') as string || user?.email?.split('@')[0] || '匿名用户'

  const headersList = await headers()
  const realIp = headersList.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1'
  let ipLocation = '未知'
  try {
    const res = await fetch(`http://ip-api.com/json/${realIp}?lang=zh-CN`)
    const data = await res.json()
    if (data.status === 'success') ipLocation = data.city || data.regionName || '未知'
  } catch (e) {}

  if (!title || !content) return { success: false, error: '请填写完整信息。' }

  const { error } = await supabase.from('community_questions').insert({
    user_id: user.id, user_name: userName, title, content, ip_location: ipLocation,
    status: 'pending'
  })
  
  if (error) return { success: false, error: error.message }

  try {
    await supabase.rpc('notify_admins', {
      p_type: 'pending_question',
      p_content: `提问：${title}`,
    })
  } catch {}

  revalidatePath('/community/qa')
  revalidatePath('/dashboard/qa')
  revalidatePath('/admin/review')
  return { success: true }
}

export async function submitReply(questionId: number, content: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: '请先登录后再回复' }

  const { data: profile } = await supabase.from('profiles').select('is_muted, username').eq('id', user.id).single()
  if (profile?.is_muted) return { success: false, error: '您的账号已被禁言。' }

  const text = content?.trim()
  if (!text) return { success: false, error: '回复内容不能为空' }
  if (text.length > 2000) return { success: false, error: '回复内容最多 2000 个字' }

  const { data: question } = await supabase
    .from('community_questions')
    .select('id, title, status')
    .eq('id', questionId)
    .eq('status', 'approved')
    .single()

  if (!question) return { success: false, error: '该提问暂不可回复' }

  const userName = profile?.username || user.email?.split('@')[0] || '匿名用户'

  const { error } = await supabase.from('community_question_replies').insert({
    question_id: questionId,
    user_id: user.id,
    user_name: userName,
    content: text,
    status: 'pending',
  })

  if (error) return { success: false, error: error.message }

  try {
    await supabase.rpc('notify_admins', {
      p_type: 'pending_reply',
      p_content: `回复：${question.title || '提问'}`,
    })
  } catch {}

  revalidatePath('/community/qa')
  revalidatePath('/dashboard/qa')
  revalidatePath('/admin/review')
  return { success: true }
}

export async function deleteMyQuestion(id: number) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: '未登录' }
  const { error } = await supabase.from('community_questions').delete().eq('id', id).eq('user_id', user.id)
  if (error) return { success: false, error: error.message }
  revalidatePath('/dashboard/qa'); revalidatePath('/community/qa')
  return { success: true }
}