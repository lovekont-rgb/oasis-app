'use server'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth/require-admin'

export async function createGroup(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: '无权限' }
  
  const supabase = await createClient()
  const data = {
    name: formData.get('name') as string,
    description: formData.get('description') as string,
    icon: formData.get('icon') as string,
    sort_order: Number(formData.get('sort_order')) || 0,
  }
  const { error } = await supabase.from('course_groups').insert(data)
  if (error) return { success: false, error: error.message }
  revalidatePath('/admin/course-groups')
  revalidatePath('/modules')
  return { success: true }
}

export async function updateGroup(id: number, formData: FormData) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: '无权限' }

  const supabase = await createClient()
  const data = {
    name: formData.get('name') as string,
    description: formData.get('description') as string,
    icon: formData.get('icon') as string,
    sort_order: Number(formData.get('sort_order')) || 0,
  }
  const { error } = await supabase.from('course_groups').update(data).eq('id', id)
  if (error) return { success: false, error: error.message }
  revalidatePath('/admin/course-groups')
  revalidatePath('/modules')
  return { success: true }
}

export async function deleteGroupAction(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin.ok) return
  
  const id = Number(formData.get('id'))
  const supabase = await createClient()
  // 注意：删除大模块时，底下的课程 group_id 会自动置空（on delete set null）
  await supabase.from('course_groups').delete().eq('id', id)
  revalidatePath('/admin/course-groups')
  revalidatePath('/modules')
}