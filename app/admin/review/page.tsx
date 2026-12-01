import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/auth/require-admin';
import ReviewClient from './ReviewClient';

export const instant = false;

export default async function AdminReviewPage() {
  const admin = await requireAdmin();
  if (!admin.ok) redirect('/login');

  const supabase = await createClient();

  // 1. 查待审作品
  const { data: pendingPortfolios } = await supabase
    .from('portfolios')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true });

  // 2. 查待审提问
  const { data: pendingQuestions } = await supabase
    .from('community_questions')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true });

  return (
    <div>
      <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
        内容安全审核
      </h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
        审核用户上传的作品与发表的提问。通过后将立即公开展示，驳回必须填写理由。
      </p>
      
      <ReviewClient 
        initialPortfolios={pendingPortfolios || []} 
        initialQuestions={pendingQuestions || []} 
      />
    </div>
  );
}