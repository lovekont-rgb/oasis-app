'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

type CoursePayload = {
  title: string
  icon: string
  meta: string
  description: string
  detailed_description: string
  prereq: string
  group_id: number | null
  access_level: string
  syllabus: string[]
  chips: string[]
  chapters: any[]
}

function cleanPayload(p: CoursePayload): CoursePayload | { error: string } {
  if (!p.title?.trim()) return { error: '请填写课程标题' }
  if (!p.group_id) return { error: '请选择所属大模块' }
  if (!['public', 'logged_in'].includes(p.access_level)) return { error: '普通用户只能上传公开课或普通用户课' }
  return {
    ...p,
    title: p.title.trim(),
    icon: p.icon?.trim() || '📚',
    meta: p.meta?.trim() || '',
    description: p.description?.trim() || '',
    detailed_description: p.detailed_description?.trim() || '',
    prereq: p.prereq?.trim() || '无',
    syllabus: Array.isArray(p.syllabus) ? p.syllabus : [],
    chips: Array.isArray(p.chips) ? p.chips : [],
    chapters: Array.isArray(p.chapters) ? p.chapters : [],
  }
}

async function notifyAdmins(supabase: any, title: string) {
  try {
    await supabase.rpc('notify_admins', {
      p_type: 'pending_course',
      p_content: `课程：${title || '未命名'}`,
    })
  } catch {}
}

export async function saveUserCourse(
  payload: CoursePayload,
  submit: boolean,
  courseId?: number,
  revisionId?: number
): Promise<{ success: boolean; error?: string; id?: number; revisionId?: number }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: '请先登录' }

  const { data: profile } = await supabase.from('profiles').select('is_muted').eq('id', user.id).single()
  if (profile?.is_muted) return { success: false, error: '您的账号已被禁言' }

  const cleaned = cleanPayload(payload)
  if ('error' in cleaned) return { success: false, error: cleaned.error }

  const base: any = {
    ...cleaned,
    updated_at: new Date().toISOString(),
  }
  if (submit) {
    base.submitted_at = new Date().toISOString()
    base.reject_reason = null
  }

  // 新建课程
  if (!courseId) {
    const { data, error } = await supabase.from('courses').insert({
      ...base,
      author_id: user.id,
      status: submit ? 'pending' : 'draft',
      approved_at: null,
      reject_reason: null,
    }).select('id').single()
    if (error) return { success: false, error: error.message }
    if (submit) await notifyAdmins(supabase, cleaned.title)
    revalidatePath('/dashboard/courses')
    revalidatePath('/admin/review')
    return { success: true, id: data.id }
  }

  const { data: course } = await supabase.from('courses').select('*').eq('id', courseId).eq('author_id', user.id).single()
  if (!course) return { success: false, error: '课程不存在或无权编辑' }

  // 已发布课程：走修改版本
  if (course.status === 'approved') {
    let rev: any = null
    if (revisionId) {
      const { data } = await supabase.from('course_revisions').select('*').eq('id', revisionId).eq('course_id', courseId).eq('author_id', user.id).single()
      rev = data
    }
    if (!rev) {
      const { data } = await supabase.from('course_revisions').select('*').eq('course_id', courseId).in('status', ['draft', 'pending', 'rejected']).order('created_at', { ascending: false }).limit(1).maybeSingle()
      rev = data
    }
    if (rev?.status === 'pending') return { success: false, error: '修改正在审核中，暂不能再次编辑' }

    if (rev) {
      const { error } = await supabase.from('course_revisions').update({
        ...base,
        author_id: user.id,
        status: submit ? 'pending' : 'draft',
      }).eq('id', rev.id)
      if (error) return { success: false, error: error.message }
      if (submit) await notifyAdmins(supabase, cleaned.title)
      revalidatePath('/dashboard/courses')
      revalidatePath('/admin/review')
      return { success: true, id: courseId, revisionId: rev.id }
    }

    const { data, error } = await supabase.from('course_revisions').insert({
      ...base,
      course_id: courseId,
      author_id: user.id,
      access_level: cleaned.access_level,
      status: submit ? 'pending' : 'draft',
    }).select('id').single()
    if (error) return { success: false, error: error.message }
    if (submit) await notifyAdmins(supabase, cleaned.title)
    revalidatePath('/dashboard/courses')
    revalidatePath('/admin/review')
    return { success: true, id: courseId, revisionId: data.id }
  }

  if (course.status === 'pending') return { success: false, error: '课程正在审核中，暂不能编辑' }
  const { error } = await supabase.from('courses').update({
    ...base,
    status: submit ? 'pending' : 'draft',
  }).eq('id', courseId).eq('author_id', user.id)
  if (error) return { success: false, error: error.message }
  if (submit) await notifyAdmins(supabase, cleaned.title)
  revalidatePath('/dashboard/courses')
  revalidatePath('/admin/review')
  return { success: true, id: courseId }
}

export async function submitUserCourse(courseId: number, revisionId?: number) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: '请先登录' }

  if (revisionId) {
    const { data: rev } = await supabase.from('course_revisions').select('*').eq('id', revisionId).eq('author_id', user.id).single()
    if (!rev) return { success: false, error: '修改记录不存在' }
    if (rev.status === 'pending') return { success: false, error: '已经在审核中' }
    const { error } = await supabase.from('course_revisions').update({
      status: 'pending',
      submitted_at: new Date().toISOString(),
      reject_reason: null,
    }).eq('id', revisionId)
    if (error) return { success: false, error: error.message }
    await notifyAdmins(supabase, rev.title)
    revalidatePath('/dashboard/courses')
    revalidatePath('/admin/review')
    return { success: true }
  }

  const { data: course } = await supabase.from('courses').select('*').eq('id', courseId).eq('author_id', user.id).single()
  if (!course) return { success: false, error: '课程不存在' }
  if (course.status === 'approved') return { success: false, error: '已发布课程请编辑修改版本后再提交' }
  if (course.status === 'pending') return { success: false, error: '已经在审核中' }
  const { error } = await supabase.from('courses').update({
    status: 'pending',
    submitted_at: new Date().toISOString(),
    reject_reason: null,
  }).eq('id', courseId)
  if (error) return { success: false, error: error.message }
  await notifyAdmins(supabase, course.title)
  revalidatePath('/dashboard/courses')
  revalidatePath('/admin/review')
  return { success: true }
}

export async function deleteUserCourse(courseId: number) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: '请先登录' }
  const { data: course } = await supabase.from('courses').select('status').eq('id', courseId).eq('author_id', user.id).single()
  if (!course) return { success: false, error: '课程不存在' }
  if (!['draft', 'rejected'].includes(course.status)) return { success: false, error: '只有草稿或被驳回的课程可以删除' }
  const { error } = await supabase.from('courses').delete().eq('id', courseId).eq('author_id', user.id)
  if (error) return { success: false, error: error.message }
  revalidatePath('/dashboard/courses')
  return { success: true }
}

export async function deleteUserRevision(revisionId: number) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: '请先登录' }
  const { data: rev } = await supabase.from('course_revisions').select('status').eq('id', revisionId).eq('author_id', user.id).single()
  if (!rev) return { success: false, error: '修改记录不存在' }
  if (!['draft', 'rejected'].includes(rev.status)) return { success: false, error: '只有草稿或被驳回的修改可以删除' }
  const { error } = await supabase.from('course_revisions').delete().eq('id', revisionId).eq('author_id', user.id)
  if (error) return { success: false, error: error.message }
  revalidatePath('/dashboard/courses')
  return { success: true }
}