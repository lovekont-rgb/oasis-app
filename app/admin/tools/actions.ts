'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth/require-admin'

// 解析前端传过来的逗号分隔字符串为数组
function parseFeatures(featuresStr: string | null): string[] {
  if (!featuresStr) return []
  return featuresStr.split(/[,，]/).map(f => f.trim()).filter(Boolean)
}

// 1. 新增工具
export async function createTool(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: '无权限操作' }

  const supabase = await createClient()
  const name = formData.get('name') as string
  const category = formData.get('category') as string
  const pricing = formData.get('pricing') as string
  const description = formData.get('description') as string
  const website_url = formData.get('website_url') as string
  const full_description = formData.get('full_description') as string
  const featuresStr = formData.get('features') as string

  if (!name || !category || !pricing) {
    return { success: false, error: '名称、分类和定价必须填写。' }
  }

  const { error } = await supabase.from('tools').insert({ 
    name, category, pricing, 
    description: description || '', 
    website_url: website_url || null,
    full_description: full_description || null,
    features: parseFeatures(featuresStr)
  })
  
  if (error) {
    console.error('Supabase Insert Error:', error)
    return { success: false, error: error.message }
  }
  
  revalidatePath('/admin/tools')
  revalidatePath('/tools')
  revalidatePath('/')
  return { success: true }
}

// 2. 更新工具（新增）
export async function updateTool(id: number, formData: FormData) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: '无权限操作' }

  const supabase = await createClient()
  const name = formData.get('name') as string
  const category = formData.get('category') as string
  const pricing = formData.get('pricing') as string
  const description = formData.get('description') as string
  const website_url = formData.get('website_url') as string
  const full_description = formData.get('full_description') as string
  const featuresStr = formData.get('features') as string

  const { error } = await supabase.from('tools').update({ 
    name, category, pricing, 
    description: description || '', 
    website_url: website_url || null,
    full_description: full_description || null,
    features: parseFeatures(featuresStr)
  }).eq('id', id)
  
  if (error) return { success: false, error: error.message }
  
  revalidatePath('/admin/tools')
  revalidatePath('/tools')
  revalidatePath(`/tools/${id}`)
  revalidatePath('/')
  return { success: true }
}

// 3. 删除工具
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

// 4. 专门用于表单调用的删除动作
export async function deleteToolAction(formData: FormData): Promise<void> {
  const id = Number(formData.get('id'))
  if (id) {
    await deleteTool(id)
  }
}

// 解析工具数组和标签数组
function parseArray(str: string | null) {
  if (!str) return []
  return str.split(/[,，]/).map(s => s.trim()).filter(Boolean)
}
// 插入或更新的时候加上：
tags: parseArray(formData.get('tags') as string)