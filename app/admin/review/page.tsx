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
  ] = await Promise.all([
    supabase.from('portfolios').select('*').eq('status', 'pending').order('created_at', { ascending: true }),
    supabase.from('community_questions').select('*').eq('status', 'pending').order('created_at', { ascending: true }),
    supabase.from('community_question_replies').select('*').eq('status', 'pending').order('created_at', { ascending: true }),
  ]);

  let pendingReplies = pendingRepliesRaw || [];
  if (pendingReplies.length > 0) {
    const ids = Array.from(new Set(pendingReplies.map((r: any) => r.question_id)));
    const { data: questions } = await supabase.from('community_questions').select('id, title').in('id', ids);
    const map = new Map((questions || []).map((q: any) => [q.id, q.title]));
    pendingReplies = pendingReplies.map((r: any) => ({ ...r, question_title: map.get(r.question_id) || '提问' }));
  }

  return (
    <div>
      <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
        内容安全审核
      </h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
        审核用户上传的作品、提问与回复。通过后将立即公开展示，驳回必须填写理由。
      </p>
      
      <ReviewClient 
        initialPortfolios={pendingPortfolios || []} 
        initialQuestions={pendingQuestions || []} 
        initialReplies={pendingReplies}
      />
    </div>
  );
}