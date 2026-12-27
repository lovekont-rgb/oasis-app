'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { isOwnerEmail } from '@/lib/auth/constants';
import type { Notification, NotificationFilter } from '@/lib/types/notification';

const SELECT = '*, actor:profiles!notifications_actor_id_fkey(id, username, avatar_url)';

export async function getBellData(): Promise<{ count: number; items: Notification[] }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { count: 0, items: [] };

  const [profileRes, unreadRes, itemsRes] = await Promise.all([
    supabase.from('profiles').select('role').eq('id', user.id).single(),
    supabase
      .from('notifications')
      .select('id, type')
      .eq('user_id', user.id)
      .eq('is_read', false),
    supabase
      .from('notifications')
      .select(SELECT)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  const isAdmin = isOwnerEmail(user.email) || profileRes.data?.role === 'admin';
  const unreadRows = unreadRes.data ?? [];
  let items = (itemsRes.data ?? []) as unknown as Notification[];

  if (!isAdmin) {
    return {
      count: unreadRows.length,
      items: items.slice(0, 5),
    };
  }

  const [
    { count: pendingPortfolios },
    { count: pendingQuestions },
    { count: pendingReplies },
    { count: pendingCourses },
    { count: pendingRevisions },
  ] = await Promise.all([
    supabase.from('portfolios').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('community_questions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('community_question_replies').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('courses').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('course_revisions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ]);

  const pendingTotal =
    (pendingPortfolios || 0) +
    (pendingQuestions || 0) +
    (pendingReplies || 0) +
    (pendingCourses || 0) +
    (pendingRevisions || 0);

  // 管理员以实时待审核数据为准，避免旧的未读 review 通知重复或审核后还残留
  items = items.filter((n) => !(n.type === 'review' && !n.is_read));

  if (pendingTotal > 0) {
    const summaryItem = {
      id: -1,
      user_id: user.id,
      actor_id: null,
      type: 'review',
      sub_type: 'pending_review_summary',
      title: `有 ${pendingTotal} 项待审核任务`,
      content: `作品 ${pendingPortfolios || 0} · 提问 ${pendingQuestions || 0} · 回复 ${pendingReplies || 0} · 课程 ${(pendingCourses || 0) + (pendingRevisions || 0)}`,
      link: '/admin/review',
      is_read: false,
      created_at: new Date().toISOString(),
      actor_count: 1,
      actor_ids: [],
      actor: null,
    } as unknown as Notification;

    items = [summaryItem, ...items];
  }

  const nonReviewUnread = unreadRows.filter((r: any) => r.type !== 'review').length;
  const count = nonReviewUnread + pendingTotal;

  return {
    count,
    items: items.slice(0, 5),
  };
}

export async function markRead(id: number): Promise<{ success: boolean }> {
  if (id < 0) return { success: true };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false };

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return { success: false };
  revalidatePath('/notifications');
  return { success: true };
}

export async function markAllRead(): Promise<{ success: boolean }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false };

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', user.id)
    .eq('is_read', false);

  if (error) return { success: false };
  revalidatePath('/notifications');
  return { success: true };
}

export async function deleteNotification(id: number): Promise<{ success: boolean }> {
  if (id < 0) return { success: true };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false };

  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return { success: false };
  revalidatePath('/notifications');
  return { success: true };
}

export async function loadMore(
  before: string,
  filter: NotificationFilter,
): Promise<{ items: Notification[] }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { items: [] };

  let q = supabase
    .from('notifications')
    .select(SELECT)
    .eq('user_id', user.id)
    .lt('created_at', before)
    .order('created_at', { ascending: false })
    .limit(20);

  if (filter === 'unread') q = q.eq('is_read', false);
  else if (filter !== 'all') q = q.eq('type', filter);

  const { data } = await q;
  return { items: (data ?? []) as unknown as Notification[] };
}