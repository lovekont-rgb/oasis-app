'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/auth/require-admin';

function addOneYear(base: Date) {
  const d = new Date(base);
  d.setFullYear(d.getFullYear() + 1);
  return d;
}

async function checkPermission(targetId: string) {
  const admin = await requireAdmin();
  if (!admin.ok) throw new Error(admin.error || '未登录或无权操作');

  if (targetId === admin.userId) {
    throw new Error('不能对自己执行此操作');
  }

  const supabase = await createClient();
  const { data: targetProfile, error: targetErr } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', targetId)
    .single();

  if (targetErr || !targetProfile) {
    throw new Error('目标用户不存在或无权读取');
  }

  if (!admin.isOwner && (targetProfile.role === 'admin' || targetProfile.role === 'owner')) {
    throw new Error('不能操作同级或更高级别的管理员');
  }

  return { supabase, admin };
}

async function notifyUser(
  supabase: any,
  userId: string,
  subType: string,
  title: string,
  content: string,
  link = '/dashboard/advanced'
) {
  try {
    await supabase.rpc('notify_user', {
      p_user_id: userId,
      p_type: 'account',
      p_sub_type: subType,
      p_title: title,
      p_content: content,
      p_link: link,
      p_actor_id: null,
    });
  } catch {}
}

export async function updateUserRole(targetId: string, newRole: 'user' | 'admin') {
  try {
    const { supabase } = await checkPermission(targetId);
    const { data, error } = await supabase
      .from('profiles')
      .update({ role: newRole })
      .eq('id', targetId)
      .select('id');

    if (error) return { success: false, error: error.message };
    if (!data || data.length === 0) return { success: false, error: '更新失败：没有权限或用户不存在' };

    revalidatePath('/admin/users');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function toggleUserMute(targetId: string, isMuted: boolean) {
  try {
    const { supabase } = await checkPermission(targetId);
    const { data, error } = await supabase
      .from('profiles')
      .update({ is_muted: isMuted })
      .eq('id', targetId)
      .select('id');

    if (error) return { success: false, error: error.message };
    if (!data || data.length === 0) return { success: false, error: '更新失败：没有权限或用户不存在' };

    revalidatePath('/admin/users');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function toggleUserBan(targetId: string, isBanned: boolean) {
  try {
    const { supabase } = await checkPermission(targetId);
    const { data, error } = await supabase
      .from('profiles')
      .update({ is_banned: isBanned })
      .eq('id', targetId)
      .select('id');

    if (error) return { success: false, error: error.message };
    if (!data || data.length === 0) return { success: false, error: '更新失败：没有权限或用户不存在' };

    revalidatePath('/admin/users');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function grantAdvancedAccess(targetId: string, days: number = 365) {
  try {
    const { supabase, admin } = await checkPermission(targetId);
    const now = new Date();

    const { data: existing, error: existingErr } = await supabase
      .from('advanced_unlocks')
      .select('id, status, expires_at')
      .eq('user_id', targetId)
      .maybeSingle();

    if (existingErr) return { success: false, error: existingErr.message };

    let baseDate = now;
    let isRenewal = false;

    if (existing && existing.status === 'active' && existing.expires_at) {
      const existingExpires = new Date(existing.expires_at);
      if (!isNaN(existingExpires.getTime()) && existingExpires.getTime() > now.getTime()) {
        baseDate = existingExpires;
        isRenewal = true;
      }
    }

    const expires = days === 365 ? addOneYear(baseDate) : new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);

    if (existing) {
      const { data, error } = await supabase
        .from('advanced_unlocks')
        .update({
          status: 'active',
          source: 'admin',
          reason: isRenewal ? '管理员续期1年' : '管理员手动开通1年',
          unlocked_at: isRenewal ? undefined : now.toISOString(),
          expires_at: expires.toISOString(),
          reminder_3d_sent_at: null,
          created_by: admin.userId,
          updated_at: now.toISOString(),
        })
        .eq('user_id', targetId)
        .select('id');

      if (error) return { success: false, error: error.message };
      if (!data || data.length === 0) return { success: false, error: '操作失败：无权限或记录不存在' };
    } else {
      const { data, error } = await supabase
        .from('advanced_unlocks')
        .insert({
          user_id: targetId,
          status: 'active',
          source: 'admin',
          reason: '管理员手动开通1年',
          unlocked_at: now.toISOString(),
          expires_at: expires.toISOString(),
          created_by: admin.userId,
          updated_at: now.toISOString(),
        })
        .select('id');

      if (error) return { success: false, error: error.message };
      if (!data || data.length === 0) return { success: false, error: '开通失败：无权限' };
    }

    await notifyUser(
      supabase,
      targetId,
      isRenewal ? 'advanced_manual_renewed' : 'advanced_manual_granted',
      isRenewal ? '管理员已为你续期进阶课权限' : '管理员已为你开通进阶课权限',
      `你的进阶课权限有效期至 ${expires.toLocaleString('zh-CN')}。`
    );

    revalidatePath('/admin/users');
    revalidatePath('/dashboard/advanced');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function revokeAdvancedAccess(targetId: string) {
  try {
    const { supabase } = await checkPermission(targetId);
    const { data, error } = await supabase
      .from('advanced_unlocks')
      .update({
        status: 'revoked',
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', targetId)
      .select('id');

    if (error) return { success: false, error: error.message };
    if (!data || data.length === 0) return { success: false, error: '撤销失败：无权限或记录不存在' };

    await notifyUser(
      supabase,
      targetId,
      'advanced_revoked',
      '进阶课权限已被管理员撤销',
      '你的进阶课权限已被管理员撤销，如有疑问请联系管理员。'
    );

    revalidatePath('/admin/users');
    revalidatePath('/dashboard/advanced');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function runAdvancedUnlockCheck() {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) return { success: false, error: admin.error || '无权限操作' };

    const supabase = await createClient();
    const threeDaysLater = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();

    const { data: rows, error: rowsErr } = await supabase
      .from('advanced_unlocks')
      .select('user_id')
      .eq('status', 'active')
      .lte('expires_at', threeDaysLater);

    if (rowsErr) return { success: false, error: rowsErr.message };

    let processed = 0;
    for (const row of rows || []) {
      try {
        await supabase.rpc('sync_advanced_unlock', { p_user_id: row.user_id });
        processed += 1;
      } catch {}
    }

    revalidatePath('/admin/users');
    return { success: true, processed };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}