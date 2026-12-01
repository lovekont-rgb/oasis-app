import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';

export const instant = false;
export const dynamic = 'force-dynamic';

export default async function AuthorPage({ params }: { params: Promise<{ name: string }> }) {
  const resolvedParams = await params;
  const decodedName = decodeURIComponent(resolvedParams.name || '');
  const supabase = await createClient();

  // 1. 找用户档案（支持 UUID 和 username 查找）
  let profile = null;
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decodedName);
  
  if (isUUID) {
    const { data } = await supabase.from('profiles').select('*').eq('id', decodedName).single();
    profile = data;
  }
  
  if (!profile) {
    const { data } = await supabase.from('profiles').select('*').eq('username', decodedName).single();
    profile = data;
  }

  // 兜底展示信息：哪怕没找到用户，也能展示出名字，不 404
  const authorName = profile?.username || decodedName || '匿名创作者';
  const authorAvatar = profile?.avatar_url || null;
  const authorBio = profile?.bio || '这位创作者还没有填写简介。';
  const authorInitial = authorName.charAt(0).toUpperCase();

  // 2. 查作品：如果有真实 ID 就按 ID 查，没有就按名字查
  let query = supabase.from('portfolios').select('*').eq('status', 'approved');
  
  if (profile?.id) {
    query = query.eq('user_id', profile.id);
  } else {
    query = query.eq('author_name', decodedName);
  }
  
  const { data: portfolios } = await query.order('created_at', { ascending: false });
  const items = portfolios || [];

  // 3. 计算总获赞数
  const totalLikes = items.reduce((sum, item) => sum + (item.likes_count || 0), 0);

  return (
    <main className="page-container" style={{ paddingTop: 120 }}>
      <div className="ui-badge">
        <span className="ui-badge-dot" />
        CREATOR PROFILE
      </div>

      {/* 作者名片 */}
      <div className="ui-card" style={{ display: 'flex', alignItems: 'center', gap: 32, padding: 40, marginBottom: 48 }}>
        <div style={{ width: 100, height: 100, borderRadius: '50%', background: 'linear-gradient(135deg, var(--violet), var(--cyan))', overflow: 'hidden', display: 'grid', placeItems: 'center', fontSize: 40, fontWeight: 'bold', color: '#fff', flexShrink: 0 }}>
          {authorAvatar ? (
            <img src={authorAvatar} alt={authorName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            authorInitial
          )}
        </div>
        <div>
          <h1 style={{ fontSize: '2rem', fontFamily: 'Syne, sans-serif', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 12 }}>{authorName}</h1>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: 600, marginBottom: 16 }}>{authorBio}</p>
          <div style={{ display: 'flex', gap: 24, fontSize: 13, color: 'var(--text-dim)', fontFamily: 'Orbitron, sans-serif' }}>
            <span>作品 {items.length}</span>
            <span>获赞 {totalLikes}</span>
          </div>
        </div>
      </div>

      {/* 作品网格 */}
      <h2 className="ui-section-title" style={{ marginTop: 0 }}>TA 的作品</h2>
      {items.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 0', border: '1px dashed var(--border-subtle)', borderRadius: 20 }}>
          <p style={{ color: 'var(--text-secondary)' }}>该创作者暂无展示的作品。</p>
        </div>
      ) : (
        <div className="ui-grid-3">
          {items.map((item) => (
            <Link key={item.id} href={`/portfolio/${item.id}`} style={{ textDecoration: 'none' }}>
              <div className="ui-card" style={{ padding: 0, overflow: 'hidden', height: '100%' }}>
                <div style={{ position: 'relative', paddingTop: '60%', background: 'var(--bg-void)' }}>
                  <img src={item.cover_url || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe'} alt={item.title} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
                <div style={{ padding: 20 }}>
                  <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>{item.title}</h3>
                  <p style={{ fontSize: 12, color: 'var(--text-dim)' }}>{item.category}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}