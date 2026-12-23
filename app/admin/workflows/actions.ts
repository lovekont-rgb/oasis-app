'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth/require-admin'

function parseIds(raw: FormDataEntryValue | null): number[] {
  const str = String(raw || '').trim()
  if (!str) return []
  return Array.from(new Set(
    str.split(',')
      .map(s => Number(s.trim()))
      .filter(n => Number.isFinite(n) && n > 0)
  ))
}

function parseTags(raw: FormDataEntryValue | null): string[] {
  const str = String(raw || '').trim()
  if (!str) return []
  return Array.from(new Set(
    str.split(/[,，\n]/).map(s => s.trim()).filter(Boolean)
  ))
}

function parseSteps(raw: FormDataEntryValue | null): any[] {
  const str = String(raw || '[]')
  try {
    const arr = JSON.parse(str)
    if (!Array.isArray(arr)) return []
    return arr.map((s: any) => ({
      title: String(s?.title || '').trim(),
      desc: String(s?.desc || '').trim(),
      tool_id: s?.tool_id ? Number(s.tool_id) : null,
      tool_name: String(s?.tool_name || '').trim(),
      prompt_sample: String(s?.prompt_sample || ''),
      tips: String(s?.tips || '').trim(),
      output: String(s?.output || '').trim(),
    })).filter((s: any) => s.title || s.desc)
  } catch {
    return []
  }
}

function buildWorkflowData(formData: FormData) {
  const statusRaw = String(formData.get('status') || 'draft')
  const status = statusRaw === 'published' ? 'published' : 'draft'

  return {
    title: String(formData.get('title') || '').trim(),
    summary: String(formData.get('summary') || '').trim(),
    deliverable: String(formData.get('deliverable') || '').trim(),
    difficulty: String(formData.get('difficulty') || '入门').trim() || '入门',
    estimated_time: String(formData.get('estimated_time') || '').trim(),
    cover_icon: String(formData.get('cover_icon') || '🎬').trim() || '🎬',
    tags: parseTags(formData.get('tags')),
    steps: parseSteps(formData.get('steps')),
    course_ids: parseIds(formData.get('course_ids')),
    prompt_ids: parseIds(formData.get('prompt_ids')),
    project_ids: parseIds(formData.get('project_ids')),
    status,
    sort_order: Number(formData.get('sort_order')) || 0,
  }
}

function revalidateWorkflowPaths(id?: number) {
  revalidatePath('/admin/workflows')
  revalidatePath('/workflows')
  revalidatePath('/tools')
  revalidatePath('/')
  revalidatePath('/search')
  if (id) revalidatePath(`/workflows/${id}`)
}

export async function createWorkflow(formData: FormData) {
  try {
    const admin = await requireAdmin()
    if (!admin.ok) return { success: false, error: admin.error || '无权限操作' }

    const data = buildWorkflowData(formData)
    if (!data.title) return { success: false, error: '请填写工作流标题' }

    const supabase = await createClient()
    const { error } = await supabase.from('workflows').insert(data)
    if (error) return { success: false, error: error.message }

    revalidateWorkflowPaths()
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || '创建失败' }
  }
}

export async function updateWorkflow(id: number, formData: FormData) {
  try {
    const admin = await requireAdmin()
    if (!admin.ok) return { success: false, error: admin.error || '无权限操作' }

    const data = buildWorkflowData(formData)
    if (!data.title) return { success: false, error: '请填写工作流标题' }

    const supabase = await createClient()
    const { error } = await supabase
      .from('workflows')
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) return { success: false, error: error.message }

    revalidateWorkflowPaths(id)
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || '更新失败' }
  }
}

export async function deleteWorkflowAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin()
  if (!admin.ok) throw new Error('无权限操作')

  const id = Number(formData.get('id'))
  if (!id) return

  const supabase = await createClient()
  const { error } = await supabase.from('workflows').delete().eq('id', id)
  if (error) throw new Error(error.message)

  revalidateWorkflowPaths(id)
}