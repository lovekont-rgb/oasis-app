import Image from 'next/image'
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { isOwnerEmail } from '@/lib/auth/constants';
import DetailInteraction from './DetailInteraction';
import MarkdownFileViewer from './MarkdownFileViewer';

export const instant = false;

export default async function PortfolioDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();

  const { data: item } = await supabase.from('portfolios').select('*').eq('id', id).single();
  if (!item) notFound();

  const isOwner = !!user && item.user_id === user.id;
  let isAdmin = false;
  if (user) {
    if (isOwnerEmail(user.email)) {
      isAdmin = true;
    } else {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();
      isAdmin = profile?.role === 'admin';
    }
  }

  const isPublicApproved = item.status === 'approved' && item.is_public !== false;
  if (!isPublicApproved && !isOwner && !isAdmin) {
    notFound();
  }

  const rawFileUrl = String(item.file_url || '').trim();
  const safeFileUrl =
    rawFileUrl.startsWith('/') ||
    rawFileUrl.startsWith('https://') ||
    rawFileUrl.startsWith('http://')
      ? rawFileUrl
      : '';

  const isMdFile =
    item.file_type === 'md' ||
    /\.md(\?|$)/i.test(safeFileUrl);

  const { data: author } = await supabase.from('profiles').select('avatar_url, username, bio').eq('id', item.user_id).single();

  const authorName = author?.username || item.author_name || '匿名用户';
  const authorAvatar = author?.avatar_url || null;
  const authorBio = author?.bio || '这位创作者还没有填写简介。';
  const authorHref = item.user_id
    ? `/user/${item.user_id}`
    : `/portfolio/author/${encodeURIComponent(item.author_name || '匿名用户')}`;

  const { data: comments } = await supabase.from('portfolio_comments').select('*').eq('portfolio_id', id).order('created_at', { ascending: false });

  let userInteracts: any[] = [];
  if (user) {
    const { data } = await supabase.from('portfolio_interactions').select('*').eq('portfolio_id', id).eq('user_id', user.id);
    userInteracts = data || [];
  }

  const authorInitial = authorName.charAt(0).toUpperCase();

  return (
    <main className="page-container" style={{ paddingTop: 60 }}>
      <div className="responsive-grid">
        <div>
          <div style={{ width: '100%', borderRadius: 16, overflow: 'hidden', background: '#000', marginBottom: 32, border: '1px solid var(--border-subtle)' }}>
            {safeFileUrl ? (
              item.file_type === 'video' ? (
                <video src={safeFileUrl} controls style={{ width: '100%', display: 'block' }} />
              ) : isMdFile ? (
                <MarkdownFileViewer url={safeFileUrl} />
              ) : (
                <iframe src={safeFileUrl} style={{ width: '100%', height: '60vh', border: 'none' }} />
              )
            ) : (
              <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-dim)' }}>
                暂无可预览文件
              </div>
            )}
          </div>
          <h1 style={{ fontSize: 'clamp(2rem, 5vw, 2.5rem)', fontFamily: 'Syne, sans-serif', fontWeight: 800, marginBottom: 16, color: 'var(--text-primary)' }}>{item.title}</h1>
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.8, marginBottom: 24, whiteSpace: 'pre-wrap' }}>{item.content}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 40 }}>
            {item.tools?.map((t: string) => (
              <span key={t} style={{ fontSize: 12, padding: '4px 12px', borderRadius: 100, border: '1px solid var(--border-subtle)', color: 'var(--text-dim)' }}>{t}</span>
            ))}
          </div>
        </div>

        <div className="sticky-sidebar">
          <div className="ui-card" style={{ padding: 24, textAlign: 'center', marginBottom: 24 }}>
            <Link href={authorHref} style={{ textDecoration: 'none', display: 'block' }}>
              <div style={{ width: 80, height: 80, borderRadius: '50%', margin: '0 auto 16px', background: 'linear-gradient(135deg, var(--violet), var(--cyan))', overflow: 'hidden', display: 'grid', placeItems: 'center', fontSize: 32, fontWeight: 'bold', color: '#fff' }}>
                {authorAvatar ? (
                  <Image src={authorAvatar} alt={authorName} width={80} height={80} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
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

          <DetailInteraction
            portfolioId={item.id}
            initialLikes={item.likes_count || 0}
            initialDislikes={item.dislikes_count || 0}
            initialCollects={item.collects_count || 0}
            initialComments={comments || []}
            userInteracts={userInteracts}
            currentUser={user}
            isAdmin={isAdmin}
          />
        </div>
      </div>
    </main>
  );
}