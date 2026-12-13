'use server'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth/require-admin'

export async function updateSiteSetting(key: string, content: string) {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: '无权限操作' }

  const supabase = await createClient()
  const { error } = await supabase.from('site_settings').update({ content, updated_at: new Date().toISOString() }).eq('key', key)
  
  if (error) return { success: false, error: error.message }
  
  revalidatePath('/about')
  revalidatePath('/contact')
  revalidatePath('/privacy')
  // 根据 key 动态刷新对应的后台页面
  if (key === 'about_us') revalidatePath('/admin/site/about')
  if (key === 'contact_us') revalidatePath('/admin/site/contact')
  if (key === 'privacy_policy') revalidatePath('/admin/site/privacy')
  
  return { success: true }
}