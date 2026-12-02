'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/auth/require-admin';

// 内部辅助函数：校验操作权限
async function checkPermission(targetId: string) {
  const admin = await requireAdmin();
  if (!admin.ok) throw new Error('未登录或无权操作');

  // 1. 不能操作自己
  if (targetId === admin.userId) {
    throw new Error('不能对自己执行此操作');
  }

  const supabase = await createClient();
  const { data: targetProfile } = await supabase.from('profiles').select('role').eq('id', targetId).single();

  if (!targetProfile) throw new Error('目标用户不存在');

  // 2. 普通 admin 不能操作其他 admin 或 owner
  if (!admin.isOwner && (targetProfile.role === 'admin' || targetProfile.role === 'owner')) {
    throw new Error('不能操作同级或更高级别的管理员');
  }

  return { supabase, admin };
}

export async function updateUserRole(targetId: string, newRole: 'user' | 'admin') {
  try {
    const { supabase } = await checkPermission(targetId);
    const { error } = await supabase.from('profiles').update({ role: newRole }).eq('id', targetId);
    if (error) return { success: false, error: error.message };
    
    revalidatePath('/admin/users');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function toggleUserMute(targetId: string, isMuted: boolean) {
  try {
    const { supabase } = await checkPermission(targetId);
    const { error } = await supabase.from('profiles').update({ is_muted: isMuted }).eq('id', targetId);
    if (error) return { success: false, error: error.message };
    
    revalidatePath('/admin/users');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function toggleUserBan(targetId: string, isBanned: boolean) {
  try {
    const { supabase } = await checkPermission(targetId);
    const { error } = await supabase.from('profiles').update({ is_banned: isBanned }).eq('id', targetId);
    if (error) return { success: false, error: error.message };
    
    revalidatePath('/admin/users');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}