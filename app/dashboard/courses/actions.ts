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
  if (!p.title?.trim()) return { error: '请填写课程名称' }
  if (!p.group_id) return { error: '请选择所属大模块' }
  if (!p.description?.trim()) return { error: '请填写简短介绍' }
  if (!['public', 'logged_in'].includes(p.access_level)) {
    return { error: '普通用户只能上传公开课或普通用户课' }
  }
  if (!Array.isArray(p.chapters) || p.chapters.length === 0) {
    return { error: '课程目录至少需要 1 个大章' }
  }

  for (let cIdx = 0; cIdx < p.chapters.length; cIdx++) {
    const chap = p.chapters[cIdx]
    if (!chap.chapterTitle?.trim()) return { error: `第 ${cIdx + 1} 章缺少大章标题` }
    if (!Array.isArray(chap.lessons) || chap.lessons.length === 0) {
      return { error: `第 ${cIdx + 1} 章至少需要 1 个课时` }
    }
    for (let lIdx = 0; lIdx < chap.lessons.length; lIdx++) {
      const lesson = chap.lessons[lIdx]
      const label = `第 ${cIdx + 1} 章第 ${lIdx + 1} 节`
      if (!lesson.title?.trim()) return { error: `${label}缺少课时标题` }
      if (lesson.type === 'video' || lesson.type === 'doc') {
        if (!lesson.url?.trim()) return { error: `${label}「${lesson.title}」缺少上传文件` }
      } else if (lesson.type === 'article') {
        if (!lesson.content?.trim()) return { error: `${label}「${lesson.title}」缺少图文正文` }
      } else {
        return { error: `${label}课时类型无效` }
      }
    }
  }

  return {
    ...p,
    title: p.title.trim(),
    icon: p.icon?.trim() || '📚',
    meta: p.meta?.trim() || '',
    description: p.description.trim(),
    detailed_description: p.detailed_description?.trim() || p.description.trim(),
    prereq: p.prereq?.trim() || '无',
    syllabus: Array.isArray(p.syllabus) ? p.syllabus : [],
    chips: Array.isArray(p.chips) ? p.chips : [],
    chapters: p.chapters.map(ch => ({
      chapterTitle: ch.chapterTitle.trim(),
      lessons: (ch.lessons || []).map((l: any) => ({
        title: l.title.trim(),
        type: l.type,
        url: l.url || '',
        content: l.content || '',
      })),
    })),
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

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_muted, is_banned')
    .eq('id', user.id)
    .single()

  if (profile?.is_muted || profile?.is_banned) {
    return { success: false, error: '您的账号已被禁言或封禁' }
  }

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

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_muted, is_banned')
    .eq('id', user.id)
    .single()

  if (profile?.is_muted || profile?.is_banned) {
    return { success: false, error: '您的账号已被禁言或封禁' }
  }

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

  const cleaned = cleanPayload({
    title: course.title || '',
    icon: course.icon || '',
    meta: course.meta || '',
    description: course.description || '',
    detailed_description: course.detailed_description || '',
    prereq: course.prereq || '',
    group_id: course.group_id || null,
    access_level: course.access_level || 'public',
    syllabus: course.syllabus || [],
    chips: course.chips || [],
    chapters: course.chapters || [],
  })
  if ('error' in cleaned) return { success: false, error: cleaned.error }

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