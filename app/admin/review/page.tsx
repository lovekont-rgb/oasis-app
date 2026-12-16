import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/auth/require-admin';
import ReviewClient from './ReviewClient';

export const instant = false;

export default async function AdminReviewPage() {
  const admin = await requireAdmin();
  if (!admin.ok) redirect('/login');

  const supabase = await createClient();

  const [
    { data: pendingPortfolios },
    { data: pendingQuestions },
    { data: pendingRepliesRaw },
    { data: pendingCoursesRaw },
    { data: pendingRevisionsRaw },
  ] = await Promise.all([
    supabase.from('portfolios').select('*').eq('status', 'pending').order('created_at', { ascending: true }),
    supabase.from('community_questions').select('*').eq('status', 'pending').order('created_at', { ascending: true }),
    supabase.from('community_question_replies').select('*').eq('status', 'pending').order('created_at', { ascending: true }),
    supabase.from('courses').select('*').eq('status', 'pending').order('submitted_at', { ascending: true }),
    supabase.from('course_revisions').select('*').eq('status', 'pending').order('submitted_at', { ascending: true }),
  ]);

  let pendingReplies = pendingRepliesRaw || [];
  if (pendingReplies.length > 0) {
    const ids = Array.from(new Set(pendingReplies.map((r: any) => r.question_id)));
    const { data: questions } = await supabase.from('community_questions').select('id, title').in('id', ids);
    const map = new Map((questions || []).map((q: any) => [q.id, q.title]));
    pendingReplies = pendingReplies.map((r: any) => ({ ...r, question_title: map.get(r.question_id) || '提问' }));
  }

  const pendingCourses = pendingCoursesRaw || [];
  let pendingRevisions = pendingRevisionsRaw || [];

  const userIds = Array.from(new Set([
    ...pendingCourses.map((c: any) => c.author_id),
    ...pendingRevisions.map((r: any) => r.author_id),
  ].filter(Boolean)));

  let userMap = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase.from('profiles').select('id, username').in('id', userIds);
    userMap = new Map((profiles || []).map((p: any) => [p.id, p.username]));
  }

  const withAuthor = pendingCourses.map((c: any) => ({
    ...c,
    author_name: userMap.get(c.author_id) || '未知用户',
  }));

  if (pendingRevisions.length > 0) {
    const courseIds = Array.from(new Set(pendingRevisions.map((r: any) => r.course_id)));
    const { data: courses } = await supabase.from('courses').select('id, title').in('id', courseIds);
    const courseMap = new Map((courses || []).map((c: any) => [c.id, c.title]));
    pendingRevisions = pendingRevisions.map((r: any) => ({
      ...r,
      course_title: courseMap.get(r.course_id) || '课程',
      author_name: userMap.get(r.author_id) || '未知用户',
    }));
  }

  return (
    <div>
      <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
        内容安全审核
      </h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
        审核用户上传的作品、提问、回复与课程。通过后立即公开展示，驳回必须填写理由。
      </p>

      <ReviewClient
        initialPortfolios={pendingPortfolios || []}
        initialQuestions={pendingQuestions || []}
        initialReplies={pendingReplies}
        initialCourses={withAuthor}
        initialRevisions={pendingRevisions}
      />
    </div>
  );
}