'use server'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth/require-admin'

function validateAdminCourseData(data: any): string | null {
  if (!data.title?.trim()) return '请填写课程名称'
  if (!data.group_id) return '请选择所属大模块'
  if (!data.description?.trim()) return '请填写简短介绍'

  if (!Array.isArray(data.chapters) || data.chapters.length === 0) {
    return '课程目录至少需要 1 个大章'
  }

  for (let cIdx = 0; cIdx < data.chapters.length; cIdx++) {
    const chap = data.chapters[cIdx]
    if (!chap.chapterTitle?.trim()) return `第 ${cIdx + 1} 章缺少大章标题`
    if (!Array.isArray(chap.lessons) || chap.lessons.length === 0) {
      return `第 ${cIdx + 1} 章至少需要 1 个课时`
    }
    for (let lIdx = 0; lIdx < chap.lessons.length; lIdx++) {
      const lesson = chap.lessons[lIdx]
      const label = `第 ${cIdx + 1} 章第 ${lIdx + 1} 节`
      if (!lesson.title?.trim()) return `${label}缺少课时标题`
      if (lesson.type === 'video' || lesson.type === 'doc') {
        if (!lesson.url?.trim()) return `${label}「${lesson.title}」缺少上传文件`
      } else if (lesson.type === 'article') {
        if (!lesson.content?.trim()) return `${label}「${lesson.title}」缺少图文正文`
      }
    }
  }
  return null
}

function parseAdminFormData(formData: FormData) {
  const rawSyllabus = String(formData.get('syllabus') || '')
  const rawChips = String(formData.get('chips') || '')
  const rawChapters = String(formData.get('chapters') || '[]')
  let chapters: any[] = []
  try {
    chapters = JSON.parse(rawChapters)
  } catch {
    chapters = []
  }

  return {
    title: String(formData.get('title') || '').trim(),
    icon: String(formData.get('icon') || '').trim() || '📚',
    meta: String(formData.get('meta') || '').trim(),
    description: String(formData.get('description') || '').trim(),
    detailed_description: String(formData.get('detailed_description') || '').trim(),
    prereq: String(formData.get('prereq') || '').trim() || '无',
    access_level: String(formData.get('access_level') || 'public'),
    group_id: formData.get('group_id') ? Number(formData.get('group_id')) : null,
    syllabus: rawSyllabus.split('\n').map(s => s.trim()).filter(Boolean),
    chips: rawChips.split(/[,，]/).map(c => c.trim()).filter(Boolean),
    chapters,
  }
}

export async function createCourse(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: '无权限操作' }

  const data = parseAdminFormData(formData)
  const errMsg = validateAdminCourseData(data)
  if (errMsg) return { success: false, error: errMsg }

  const supabase = await createClient()
  const { error } = await supabase.from('courses').insert({
    ...data,
    detailed_description: data.detailed_description || data.description,
    status: 'approved',
    approved_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  })
  if (error) return { success: false, error: error.message }
  revalidatePath('/admin/courses')
  revalidatePath('/modules')
  return { success: true }
}

export async function updateCourse(id: number, formData: FormData) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: '无权限操作' }

  const data = parseAdminFormData(formData)
  const errMsg = validateAdminCourseData(data)
  if (errMsg) return { success: false, error: errMsg }

  const supabase = await createClient()
  const { error } = await supabase.from('courses').update({
    ...data,
    detailed_description: data.detailed_description || data.description,
    updated_at: new Date().toISOString(),
  }).eq('id', id)
  if (error) return { success: false, error: error.message }
  revalidatePath('/admin/courses')
  revalidatePath('/modules')
  revalidatePath(`/modules/${id}`)
  return { success: true }
}

export async function deleteCourseAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin()
  if (!admin.ok) throw new Error('无权限操作')

  const id = Number(formData.get('id'))
  const supabase = await createClient()
  await supabase.from('courses').delete().eq('id', id)
  revalidatePath('/admin/courses')
  revalidatePath('/modules')
}