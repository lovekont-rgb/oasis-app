'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export async function updateProfile(data: {
  username: string;
  bio: string;
  skills: string;
  github: string;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: '未登录' };

  const { data: oldProfile } = await supabase.from('profiles').select('social_links').eq('id', user.id).single();
  const currentLinks = oldProfile?.social_links || {};
  const newLinks = { ...currentLinks, github: data.github.trim() };

  const updateData: any = {
    username: data.username.trim(),
    bio: data.bio.trim(),
    skills: data.skills.split(/[,，]/).map(s => s.trim()).filter(Boolean),
    social_links: newLinks,
  };

  const { error } = await supabase.from('profiles').update(updateData).eq('id', user.id);
  
  if (error) return { success: false, error: error.message };
  
  // 刷新全站相关的所有路径
  revalidatePath('/dashboard/settings');
  revalidatePath('/dashboard');
  revalidatePath('/portfolio');
  return { success: true };
}

export async function updateAvatar(url: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: '未登录' };

  const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id);
  if (error) return { success: false, error: error.message };
  
  // 关键：刷新广场和详情页缓存
  revalidatePath('/dashboard/settings');
  revalidatePath('/portfolio');
  return { success: true };
}

export async function updatePassword(newPassword: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: '未登录' };
  if (newPassword.length < 6) return { success: false, error: '密码至少 6 位' };

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  
  if (error) return { success: false, error: error.message };
  return { success: true };
}