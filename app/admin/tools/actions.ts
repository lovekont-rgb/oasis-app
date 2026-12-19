'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth/require-admin'

function parseArray(str: string | null): string[] {
  if (!str) return []
  return str.split(/[,，\n]/).map(s => s.trim()).filter(Boolean)
}

function parseSteps(str: string | null): any[] {
  if (!str) return []
  const lines = str.split('\n').map(l => l.trim()).filter(Boolean)
  return lines.map(line => {
    const [title, ...rest] = line.split('|')
    return {
      title: (title || '').trim(),
      desc: rest.join('|').trim()
    }
  }).filter(s => s.title)
}

export async function createTool(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: '无权限操作' }

  const supabase = await createClient()
  const name = formData.get('name') as string
  const category = formData.get('category') as string
  const pricing = formData.get('pricing') as string

  if (!name || !category || !pricing) {
    return { success: false, error: '名称、分类和定价必须填写。' }
  }

  const { error } = await supabase.from('tools').insert({
    name,
    category,
    pricing,
    description: (formData.get('description') as string) || '',
    website_url: (formData.get('website_url') as string) || null,
    full_description: (formData.get('full_description') as string) || null,
    features: parseArray(formData.get('features') as string),
    tags: parseArray(formData.get('tags') as string),
    use_cases: parseArray(formData.get('use_cases') as string),
    usage_steps: parseSteps(formData.get('usage_steps') as string),
    tips: parseArray(formData.get('tips') as string),
    platforms: parseArray(formData.get('platforms') as string),
    difficulty: (formData.get('difficulty') as string) || '入门',
  })

  if (error) return { success: false, error: error.message }

  revalidatePath('/admin/tools')
  revalidatePath('/tools')
  revalidatePath('/')
  return { success: true }
}

export async function updateTool(id: number, formData: FormData) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: '无权限操作' }

  const supabase = await createClient()
  const { error } = await supabase.from('tools').update({
    name: formData.get('name') as string,
    category: formData.get('category') as string,
    pricing: formData.get('pricing') as string,
    description: (formData.get('description') as string) || '',
    website_url: (formData.get('website_url') as string) || null,
    full_description: (formData.get('full_description') as string) || null,
    features: parseArray(formData.get('features') as string),
    tags: parseArray(formData.get('tags') as string),
    use_cases: parseArray(formData.get('use_cases') as string),
    usage_steps: parseSteps(formData.get('usage_steps') as string),
    tips: parseArray(formData.get('tips') as string),
    platforms: parseArray(formData.get('platforms') as string),
    difficulty: (formData.get('difficulty') as string) || '入门',
  }).eq('id', id)

  if (error) return { success: false, error: error.message }

  revalidatePath('/admin/tools')
  revalidatePath('/tools')
  revalidatePath(`/tools/${id}`)
  revalidatePath('/')
  return { success: true }
}

export async function deleteTool(id: number): Promise<void> {
  const admin = await requireAdmin()
  if (!admin.ok) throw new Error('无权限操作')

  const supabase = await createClient()
  const { error } = await supabase.from('tools').delete().eq('id', id)
  if (error) throw new Error(error.message)

  revalidatePath('/admin/tools')
  revalidatePath('/tools')
  revalidatePath('/')
}

export async function deleteToolAction(formData: FormData): Promise<void> {
  const id = Number(formData.get('id'))
  if (id) await deleteTool(id)
}