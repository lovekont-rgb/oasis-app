import Image from 'next/image' // 👈 新增导入
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import DetailInteraction from './DetailInteraction';

export const instant = false;

export default async function PortfolioDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: item } = await supabase.from('portfolios').select('*').eq('id', id).single();
  if (!item) notFound();

  const { data: author } = await supabase.from('profiles').select('avatar_url, username, bio').eq('id', item.user_id).single();

  const authorName = author?.username || item.author_name || '匿名用户';
  const authorAvatar = author?.avatar_url || null;
  const authorBio = author?.bio || '这位创作者还没有填写简介。';
  const authorLink = item.user_id || encodeURIComponent(item.author_name);

  const { data: comments } = await supabase.from('portfolio_comments').select('*').eq('portfolio_id', id).order('created_at', { ascending: false });

  const { data: { user } } = await supabase.auth.getUser();
  let userInteracts: any[] = [];
  if (user) {
    const { data } = await supabase.from('portfolio_interactions').select('*').eq('portfolio_id', id).eq('user_id', user.id);
    userInteracts = data || [];
  }

  const authorInitial = authorName.charAt(0).toUpperCase();

  return (
    <main className="page-container" style={{ paddingTop: 120 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 40, alignItems: 'start' }}>
        
        <div>
          <div style={{ width: '100%', borderRadius: 16, overflow: 'hidden', background: '#000', marginBottom: 32, border: '1px solid var(--border-subtle)' }}>
            {item.file_type === 'video' ? (
              <video src={item.file_url} controls style={{ width: '100%', display: 'block' }} />
            ) : (
              <iframe src={item.file_url} style={{ width: '100%', height: '600px', border: 'none' }} />
            )}
          </div>
          <h1 style={{ fontSize: '2.5rem', fontFamily: 'Syne, sans-serif', fontWeight: 800, marginBottom: 16, color: 'var(--text-primary)' }}>{item.title}</h1>
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.8, marginBottom: 24, whiteSpace: 'pre-wrap' }}>{item.content}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 40 }}>
            {item.tools?.map((t: string) => (
              <span key={t} style={{ fontSize: 12, padding: '4px 12px', borderRadius: 100, border: '1px solid var(--border-subtle)', color: 'var(--text-dim)' }}>{t}</span>
            ))}
          </div>
        </div>

        <div style={{ position: 'sticky', top: 100 }}>
          <div className="ui-card" style={{ padding: 24, textAlign: 'center', marginBottom: 24 }}>
            <Link href={`/portfolio/author/${authorLink}`} style={{ textDecoration: 'none', display: 'block' }}>
              <div style={{ width: 80, height: 80, borderRadius: '50%', margin: '0 auto 16px', background: 'linear-gradient(135deg, var(--violet), var(--cyan))', overflow: 'hidden', display: 'grid', placeItems: 'center', fontSize: 32, fontWeight: 'bold', color: '#fff' }}>
                {authorAvatar ? (
<Image 
  src={authorAvatar} 
  alt={authorName} 
  width={80} 
  height={80} 
  style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
/>                ) : (
                  authorInitial
                )}
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)' }}>{authorName}</h3>
            </Link>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 16 }}>{authorBio}</p>
            {item.category === '兼职接单' && (
              <button style={{ width: '100%', padding: '10px 0', borderRadius: 100, border: 'none', background: 'var(--cyan)', color: '#05070d', fontWeight: 700, cursor: 'pointer', marginTop: 16 }}>联系 TA</button>
            )}
          </div>

          {/* 👇 这里传的参数已经完全对齐 */}
          <DetailInteraction
            portfolioId={item.id}
            initialLikes={item.likes_count || 0}
            initialDislikes={item.dislikes_count || 0}
            initialCollects={item.collects_count || 0}
            initialComments={comments || []}
            userInteracts={userInteracts}
            currentUser={user}
          />
        </div>
      </div>
    </main>
  );
}