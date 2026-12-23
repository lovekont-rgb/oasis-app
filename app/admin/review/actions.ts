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

async function clearPendingNotifications(
  supabase: any,
  subType: string,
  refId?: number | null,
  title?: string | null,
) {
  try {
    await supabase.rpc('clear_pending_review_notifications', {
      p_sub_type: subType,
      p_ref_id: refId ?? null,
      p_title: title ?? null,
    });
  } catch {}
}

async function trySyncAdvancedUnlock(supabase: any, userId: string | null | undefined) {
  if (!userId) return;
  try {
    await supabase.rpc('sync_advanced_unlock', { p_user_id: userId });
  } catch {}
}

export async function approvePortfolio(id: number) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();
    const { data: portfolio } = await supabase.from('portfolios').select('user_id, title').eq('id', id).single();
    if (portfolio?.user_id === admin.userId) return { success: false, error: '不能审核自己发布的作品' };

    const nowIso = new Date().toISOString();
    const { error } = await supabase.from('portfolios').update({
      status: 'approved',
      reject_reason: null,
      approved_at: nowIso,
    }).eq('id', id);
    if (error) return { success: false, error: error.message };

    await clearPendingNotifications(supabase, 'pending_portfolio', id, portfolio?.title);
    await notify(supabase, portfolio?.user_id, 'review', 'portfolio_approved', '你的作品已通过审核', portfolio?.title || '作品', `/portfolio/${id}`, admin.userId);
    await trySyncAdvancedUnlock(supabase, portfolio?.user_id);

    revalidatePath('/admin');
    revalidatePath('/admin/review');
    revalidatePath('/admin/portfolio');
    revalidatePath('/portfolio');
    revalidatePath('/dashboard/portfolio');
    revalidatePath('/dashboard/advanced');
    return { success: true };
  } catch (err: any) { return { success: false, error: err.message }; }
}

export async function rejectPortfolio(id: number, reason: string) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();
    const { data: portfolio } = await supabase.from('portfolios').select('user_id, title').eq('id', id).single();
    if (portfolio?.user_id === admin.userId) return { success: false, error: '不能审核自己发布的作品' };

    const { error } = await supabase.from('portfolios').update({ status: 'rejected', reject_reason: reason }).eq('id', id);
    if (error) return { success: false, error: error.message };

    await clearPendingNotifications(supabase, 'pending_portfolio', id, portfolio?.title);
    await notify(supabase, portfolio?.user_id, 'review', 'portfolio_rejected', '你的作品被驳回', reason || '不符合要求', '/dashboard/portfolio', admin.userId);

    revalidatePath('/admin');
    revalidatePath('/admin/review');
    revalidatePath('/admin/portfolio');
    revalidatePath('/dashboard/portfolio');
    return { success: true };
  } catch (err: any) { return { success: false, error: err.message }; }
}

export async function approveQuestion(id: number) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();
    const { data: question } = await supabase.from('community_questions').select('user_id, title').eq('id', id).single();
    if (question?.user_id === admin.userId) return { success: false, error: '不能审核自己发布的提问' };

    const { error } = await supabase.from('community_questions').update({ status: 'approved', reject_reason: null }).eq('id', id);
    if (error) return { success: false, error: error.message };

    await clearPendingNotifications(supabase, 'pending_question', id, question?.title);
    await notify(supabase, question?.user_id, 'review', 'question_approved', '你的提问已通过审核', question?.title || '提问', '/community/qa', admin.userId);

    revalidatePath('/admin');
    revalidatePath('/admin/review');
    revalidatePath('/community/qa');
    return { success: true };
  } catch (err: any) { return { success: false, error: err.message }; }
}

export async function rejectQuestion(id: number, reason: string) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();
    const { data: question } = await supabase.from('community_questions').select('user_id, title').eq('id', id).single();
    if (question?.user_id === admin.userId) return { success: false, error: '不能审核自己发布的提问' };

    const { error } = await supabase.from('community_questions').update({ status: 'rejected', reject_reason: reason }).eq('id', id);
    if (error) return { success: false, error: error.message };

    await clearPendingNotifications(supabase, 'pending_question', id, question?.title);
    await notify(supabase, question?.user_id, 'review', 'question_rejected', '你的提问被驳回', reason || '不符合要求', '/dashboard/qa', admin.userId);

    revalidatePath('/admin');
    revalidatePath('/admin/review');
    revalidatePath('/dashboard/qa');
    return { success: true };
  } catch (err: any) { return { success: false, error: err.message }; }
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

    await clearPendingNotifications(supabase, 'pending_reply', reply.question_id, question?.title);
    await notify(supabase, reply.user_id, 'reply', 'question_reply_approved', '你的回复已通过审核', (reply.content || '').slice(0, 80), `/community/qa#q-${reply.question_id}`, admin.userId);
    if (question?.user_id && question.user_id !== reply.user_id) {
      await notify(supabase, question.user_id, 'reply', 'question_new_reply', '有人回复了你的提问', `${reply.user_name || '用户'}：${(reply.content || '').slice(0, 80)}`, `/community/qa#q-${reply.question_id}`, reply.user_id);
    }

    revalidatePath('/admin');
    revalidatePath('/admin/review');
    revalidatePath('/community/qa');
    return { success: true };
  } catch (err: any) { return { success: false, error: err.message }; }
}

export async function rejectReply(id: number, reason: string) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();
    const { data: reply } = await supabase.from('community_question_replies').select('*').eq('id', id).single();
    if (!reply) return { success: false, error: '回复不存在' };
    const { data: question } = await supabase.from('community_questions').select('title').eq('id', reply.question_id).single();

    const { error } = await supabase.from('community_question_replies').update({ status: 'rejected', reject_reason: reason }).eq('id', id);
    if (error) return { success: false, error: error.message };

    await clearPendingNotifications(supabase, 'pending_reply', reply.question_id, question?.title);
    await notify(supabase, reply.user_id, 'review', 'question_reply_rejected', '你的回复被驳回', reason || '不符合要求', '/dashboard/qa', admin.userId);

    revalidatePath('/admin');
    revalidatePath('/admin/review');
    revalidatePath('/dashboard/qa');
    return { success: true };
  } catch (err: any) { return { success: false, error: err.message }; }
}

export async function approvePortfolioForm(formData: FormData): Promise<void> {
  await approvePortfolio(Number(formData.get('id')));
}

export async function rejectPortfolioForm(formData: FormData): Promise<void> {
  await rejectPortfolio(Number(formData.get('id')), String(formData.get('reason') || '不符合要求'));
}

// ===== 课程审核 =====

async function publishChapters(supabase: any, chapters: any[]) {
  const result = JSON.parse(JSON.stringify(chapters || []));

  async function copyPath(path: string): Promise<{ url?: string; error?: string }> {
    const { data: blob, error } = await supabase.storage.from('course-submissions').download(path);
    if (error || !blob) return { error: `私有文件读取失败：${path}` };
    const ext = path.split('.').pop() || 'bin';
    const newPath = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const arrayBuffer = await blob.arrayBuffer();
    const { error: upErr } = await supabase.storage.from('course-assets').upload(newPath, arrayBuffer, {
      contentType: blob.type || 'application/octet-stream',
    });
    if (upErr) return { error: `公开文件上传失败：${upErr.message}` };
    const { data: pub } = supabase.storage.from('course-assets').getPublicUrl(newPath);
    return { url: pub.publicUrl };
  }

  for (const ch of result) {
    for (const lesson of ch.lessons || []) {
      if (typeof lesson.url === 'string' && lesson.url.startsWith('private://')) {
        const path = lesson.url.slice('private://'.length);
        const copied = await copyPath(path);
        if (copied.error) return { error: copied.error };
        lesson.url = copied.url;
      }

      if (typeof lesson.content === 'string' && lesson.content.includes('private://')) {
        const matches: string[] = Array.from(
          new Set<string>(lesson.content.match(/private:\/\/[^\s)"']+/g) || [])
        );
        for (const m of matches) {
          const path = m.slice('private://'.length);
          const copied = await copyPath(path);
          if (copied.error) return { error: copied.error };
          lesson.content = lesson.content.split(m).join(copied.url!);
        }
      }
    }
  }
  return { chapters: result };
}

export async function approveCourse(id: number) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();
    const { data: course } = await supabase.from('courses').select('*').eq('id', id).single();
    if (!course) return { success: false, error: '课程不存在' };
    if (course.status !== 'pending') return { success: false, error: '该课程不在待审状态' };

    const pub = await publishChapters(supabase, course.chapters || []);
    if (pub.error) return { success: false, error: pub.error };

    const { error } = await supabase.from('courses').update({
      status: 'approved',
      reject_reason: null,
      approved_at: new Date().toISOString(),
      chapters: pub.chapters,
      updated_at: new Date().toISOString(),
    }).eq('id', id);
    if (error) return { success: false, error: error.message };

    await clearPendingNotifications(supabase, 'pending_course', id, course.title);
    await notify(supabase, course.author_id, 'review', 'course_approved', '你的课程已通过审核', course.title, `/modules/${id}`, admin.userId);
    await trySyncAdvancedUnlock(supabase, course.author_id);

    revalidatePath('/admin');
    revalidatePath('/admin/review');
    revalidatePath('/admin/courses');
    revalidatePath('/modules');
    revalidatePath(`/modules/${id}`);
    revalidatePath(`/learn/${id}`);
    revalidatePath('/dashboard/courses');
    revalidatePath('/dashboard/advanced');
    return { success: true };
  } catch (err: any) { return { success: false, error: err.message }; }
}

export async function rejectCourse(id: number, reason: string) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();
    const { data: course } = await supabase.from('courses').select('author_id, title').eq('id', id).single();
    if (!course) return { success: false, error: '课程不存在' };

    const { error } = await supabase.from('courses').update({
      status: 'rejected',
      reject_reason: reason,
      updated_at: new Date().toISOString(),
    }).eq('id', id);
    if (error) return { success: false, error: error.message };

    await clearPendingNotifications(supabase, 'pending_course', id, course.title);
    await notify(supabase, course.author_id, 'review', 'course_rejected', '你的课程被驳回', reason || '不符合要求', '/dashboard/courses', admin.userId);

    revalidatePath('/admin');
    revalidatePath('/admin/review');
    revalidatePath('/admin/courses');
    revalidatePath('/dashboard/courses');
    return { success: true };
  } catch (err: any) { return { success: false, error: err.message }; }
}

export async function approveCourseRevision(revisionId: number, courseId: number) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();
    const { data: rev } = await supabase.from('course_revisions').select('*').eq('id', revisionId).single();
    if (!rev) return { success: false, error: '修改记录不存在' };
    if (rev.status !== 'pending') return { success: false, error: '该修改不在待审状态' };

    const { data: course } = await supabase.from('courses').select('*').eq('id', courseId).single();
    if (!course) return { success: false, error: '课程不存在' };

    const pub = await publishChapters(supabase, rev.chapters || []);
    if (pub.error) return { success: false, error: pub.error };

    const { error: courseErr } = await supabase.from('courses').update({
      title: rev.title,
      icon: rev.icon,
      meta: rev.meta,
      description: rev.description,
      detailed_description: rev.detailed_description,
      prereq: rev.prereq,
      syllabus: rev.syllabus,
      chips: rev.chips,
      chapters: pub.chapters,
      group_id: rev.group_id,
      access_level: rev.access_level,
      updated_at: new Date().toISOString(),
    }).eq('id', courseId);
    if (courseErr) return { success: false, error: courseErr.message };

    const { error: revErr } = await supabase.from('course_revisions').update({
      status: 'approved',
      reject_reason: null,
      reviewed_at: new Date().toISOString(),
      reviewed_by: admin.userId,
      approved_at: new Date().toISOString(),
    }).eq('id', revisionId);
    if (revErr) return { success: false, error: revErr.message };

    await clearPendingNotifications(supabase, 'pending_course', courseId, rev.title);
    await notify(supabase, rev.author_id || course.author_id, 'review', 'course_revision_approved', '你的课程修改已通过审核', rev.title, `/modules/${courseId}`, admin.userId);
    await trySyncAdvancedUnlock(supabase, rev.author_id || course.author_id);

    revalidatePath('/admin');
    revalidatePath('/admin/review');
    revalidatePath('/admin/courses');
    revalidatePath('/modules');
    revalidatePath(`/modules/${courseId}`);
    revalidatePath(`/learn/${courseId}`);
    revalidatePath('/dashboard/courses');
    revalidatePath('/dashboard/advanced');
    return { success: true };
  } catch (err: any) { return { success: false, error: err.message }; }
}

export async function rejectCourseRevision(revisionId: number, reason: string) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) throw new Error('无权操作');
    const supabase = await createClient();
    const { data: rev } = await supabase.from('course_revisions').select('*').eq('id', revisionId).single();
    if (!rev) return { success: false, error: '修改记录不存在' };

    const { error } = await supabase.from('course_revisions').update({
      status: 'rejected',
      reject_reason: reason,
      reviewed_at: new Date().toISOString(),
      reviewed_by: admin.userId,
    }).eq('id', revisionId);
    if (error) return { success: false, error: error.message };

    await clearPendingNotifications(supabase, 'pending_course', rev.course_id, rev.title);
    await notify(supabase, rev.author_id, 'review', 'course_revision_rejected', '你的课程修改被驳回', reason || '不符合要求', '/dashboard/courses', admin.userId);

    revalidatePath('/admin');
    revalidatePath('/admin/review');
    revalidatePath('/dashboard/courses');
    return { success: true };
  } catch (err: any) { return { success: false, error: err.message }; }
}