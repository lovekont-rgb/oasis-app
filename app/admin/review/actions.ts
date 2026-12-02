'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/auth/require-admin';

export async function approvePortfolio(id: number) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();

    const { data: portfolio } = await supabase.from('portfolios').select('user_id').eq('id', id).single();
    if (portfolio?.user_id === admin.userId) {
      return { success: false, error: '不能审核自己发布的作品' };
    }

    const { error } = await supabase.from('portfolios').update({ status: 'approved', reject_reason: null }).eq('id', id);
    if (error) return { success: false, error: error.message };
    
    revalidatePath('/admin/review');
    revalidatePath('/admin/portfolio');
    revalidatePath('/portfolio');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function rejectPortfolio(id: number, reason: string) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();

    const { data: portfolio } = await supabase.from('portfolios').select('user_id').eq('id', id).single();
    if (portfolio?.user_id === admin.userId) {
      return { success: false, error: '不能审核自己发布的作品' };
    }

    const { error } = await supabase.from('portfolios').update({ status: 'rejected', reject_reason: reason }).eq('id', id);
    if (error) return { success: false, error: error.message };
    
    revalidatePath('/admin/review');
    revalidatePath('/admin/portfolio');
    revalidatePath('/dashboard/portfolio');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function approveQuestion(id: number) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();

    const { data: question } = await supabase.from('community_questions').select('user_id').eq('id', id).single();
    if (question?.user_id === admin.userId) {
      return { success: false, error: '不能审核自己发布的提问' };
    }

    const { error } = await supabase.from('community_questions').update({ status: 'approved', reject_reason: null }).eq('id', id);
    if (error) return { success: false, error: error.message };
    
    revalidatePath('/admin/review');
    revalidatePath('/community/qa');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function rejectQuestion(id: number, reason: string) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();

    const { data: question } = await supabase.from('community_questions').select('user_id').eq('id', id).single();
    if (question?.user_id === admin.userId) {
      return { success: false, error: '不能审核自己发布的提问' };
    }

    const { error } = await supabase.from('community_questions').update({ status: 'rejected', reject_reason: reason }).eq('id', id);
    if (error) return { success: false, error: error.message };
    
    revalidatePath('/admin/review');
    revalidatePath('/dashboard/qa');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// ✅ 兼容旧后台表单调用的包装器
export async function approvePortfolioForm(formData: FormData): Promise<void> {
  const id = Number(formData.get('id'));
  await approvePortfolio(id);
}

export async function rejectPortfolioForm(formData: FormData): Promise<void> {
  const id = Number(formData.get('id'));
  const reason = String(formData.get('reason') || '不符合要求');
  await rejectPortfolio(id, reason);
}