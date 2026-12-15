'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/auth/require-admin';

async function notify(
  supabase: any,
  userId: string | null | undefined,
  type: 'review' | 'reply' | 'interaction',
  subType: string,
  title: string,
  content: string,
  link: string,
  actorId?: string,
) {
  if (!userId) return;
  try {
    await supabase.rpc('notify_user', {
      p_user_id: userId,
      p_type: type,
      p_sub_type: subType,
      p_title: title,
      p_content: content,
      p_link: link,
      p_actor_id: actorId ?? null,
    });
  } catch {}
}

export async function approvePortfolio(id: number) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();

    const { data: portfolio } = await supabase.from('portfolios').select('user_id, title').eq('id', id).single();
    if (portfolio?.user_id === admin.userId) {
      return { success: false, error: '不能审核自己发布的作品' };
    }

    const { error } = await supabase.from('portfolios').update({ status: 'approved', reject_reason: null }).eq('id', id);
    if (error) return { success: false, error: error.message };

    await notify(supabase, portfolio?.user_id, 'review', 'portfolio_approved', '你的作品已通过审核', portfolio?.title || '作品', `/portfolio/${id}`, admin.userId);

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

    const { data: portfolio } = await supabase.from('portfolios').select('user_id, title').eq('id', id).single();
    if (portfolio?.user_id === admin.userId) {
      return { success: false, error: '不能审核自己发布的作品' };
    }

    const { error } = await supabase.from('portfolios').update({ status: 'rejected', reject_reason: reason }).eq('id', id);
    if (error) return { success: false, error: error.message };

    await notify(supabase, portfolio?.user_id, 'review', 'portfolio_rejected', '你的作品被驳回', reason || '不符合要求', '/dashboard/portfolio', admin.userId);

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

    const { data: question } = await supabase.from('community_questions').select('user_id, title').eq('id', id).single();
    if (question?.user_id === admin.userId) {
      return { success: false, error: '不能审核自己发布的提问' };
    }

    const { error } = await supabase.from('community_questions').update({ status: 'approved', reject_reason: null }).eq('id', id);
    if (error) return { success: false, error: error.message };

    await notify(supabase, question?.user_id, 'review', 'question_approved', '你的提问已通过审核', question?.title || '提问', '/community/qa', admin.userId);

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

    const { data: question } = await supabase.from('community_questions').select('user_id, title').eq('id', id).single();
    if (question?.user_id === admin.userId) {
      return { success: false, error: '不能审核自己发布的提问' };
    }

    const { error } = await supabase.from('community_questions').update({ status: 'rejected', reject_reason: reason }).eq('id', id);
    if (error) return { success: false, error: error.message };

    await notify(supabase, question?.user_id, 'review', 'question_rejected', '你的提问被驳回', reason || '不符合要求', '/dashboard/qa', admin.userId);

    revalidatePath('/admin/review');
    revalidatePath('/dashboard/qa');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function approveReply(id: number) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();

    const { data: reply } = await supabase.from('community_question_replies').select('*').eq('id', id).single();
    if (!reply) return { success: false, error: '回复不存在' };

    const { data: question } = await supabase.from('community_questions').select('user_id, title').eq('id', reply.question_id).single();

    const { error } = await supabase.from('community_question_replies').update({ status: 'approved', reject_reason: null }).eq('id', id);
    if (error) return { success: false, error: error.message };

    await notify(supabase, reply.user_id, 'reply', 'question_reply_approved', '你的回复已通过审核', (reply.content || '').slice(0, 80), `/community/qa#q-${reply.question_id}`, admin.userId);

    if (question?.user_id && question.user_id !== reply.user_id) {
      await notify(supabase, question.user_id, 'reply', 'question_new_reply', '有人回复了你的提问', `${reply.user_name || '用户'}：${(reply.content || '').slice(0, 80)}`, `/community/qa#q-${reply.question_id}`, reply.user_id);
    }

    revalidatePath('/admin/review');
    revalidatePath('/community/qa');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function rejectReply(id: number, reason: string) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();

    const { data: reply } = await supabase.from('community_question_replies').select('*').eq('id', id).single();
    if (!reply) return { success: false, error: '回复不存在' };

    const { error } = await supabase.from('community_question_replies').update({ status: 'rejected', reject_reason: reason }).eq('id', id);
    if (error) return { success: false, error: error.message };

    await notify(supabase, reply.user_id, 'review', 'question_reply_rejected', '你的回复被驳回', reason || '不符合要求', '/dashboard/qa', admin.userId);

    revalidatePath('/admin/review');
    revalidatePath('/dashboard/qa');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function approvePortfolioForm(formData: FormData): Promise<void> {
  const id = Number(formData.get('id'));
  await approvePortfolio(id);
}

export async function rejectPortfolioForm(formData: FormData): Promise<void> {
  const id = Number(formData.get('id'));
  const reason = String(formData.get('reason') || '不符合要求');
  await rejectPortfolio(id, reason);
}