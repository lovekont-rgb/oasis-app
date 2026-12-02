'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/auth/require-admin';

async function checkAdmin() {
  const admin = await requireAdmin();
  if (!admin.ok) throw new Error('无权操作');
}

export async function approvePortfolio(id: number) {
  try {
    await checkAdmin();
    const supabase = await createClient();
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
    await checkAdmin();
    const supabase = await createClient();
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
    await checkAdmin();
    const supabase = await createClient();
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
    await checkAdmin();
    const supabase = await createClient();
    const { error } = await supabase.from('community_questions').update({ status: 'rejected', reject_reason: reason }).eq('id', id);
    if (error) return { success: false, error: error.message };
    
    revalidatePath('/admin/review');
    revalidatePath('/dashboard/qa');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// ✅ 专门给后台表单调用的适配器：完美兼容 FormData
export async function approvePortfolioForm(formData: FormData) {
  const id = Number(formData.get('id'));
  return approvePortfolio(id);
}

export async function rejectPortfolioForm(formData: FormData) {
  const id = Number(formData.get('id'));
  const reason = String(formData.get('reason') || '不符合要求');
  return rejectPortfolio(id, reason);
}