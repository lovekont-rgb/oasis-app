import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';

export const instant = false;
export const dynamic = 'force-dynamic';

export default async function AuthorPage({ params }: { params: Promise<{ name: string }> }) {
  const resolvedParams = await params;
  const decodedName = decodeURIComponent(resolvedParams.name || '');
  const supabase = await createClient();

  // 1. 找用户档案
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

  // 兜底展示信息
  const authorName = profile?.username || decodedName || '匿名创作者';
  const authorAvatar = profile?.avatar_url || null;
  const authorBio = profile?.bio || '热爱 AIGC';
  const authorInitial = authorName.charAt(0).toUpperCase();

  // 2. 查该用户发布的作品
  let query = supabase.from('portfolios').select('*').eq('status', 'approved');
  if (profile?.id) {
    query = query.eq('user_id', profile.id);
  } else {
    query = query.eq('author_name', decodedName);
  }
  const { data: portfolios } = await query.order('created_at', { ascending: false });
  const items = portfolios || [];

  // 计算数据
  const totalLikes = items.reduce((sum, item) => sum + (item.likes_count || 0), 0);
  // 因为没有真实关注表，这里用写死的演示数据来还原你的设计图
  const mockFollowers = 1; 
  const mockFollowing = 0;

  return (
    <main className="page-container" style={{ paddingTop: 120, paddingBottom: 80 }}>
      
      {/* 顶部 Badge */}
      <div className="ui-badge" style={{ marginBottom: 24 }}>
        <span className="ui-badge-dot" />
        AUTHOR PROFILE
      </div>

      {/* 1:1 还原的巨幅作者名片 */}
      <div 
        className="ui-card" 
        style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: 40, 
          padding: '48px 64px', 
          marginBottom: 64, 
          background: 'linear-gradient(145deg, rgba(14,20,38,0.8), rgba(5,7,13,0.9))',
          border: '1px solid var(--border-subtle)',
          borderRadius: 24
        }}
      >
        {/* 左侧大头像 */}
        <div style={{ 
          width: 120, height: 120, borderRadius: '50%', 
          background: 'linear-gradient(135deg, var(--violet), var(--cyan))', 
          overflow: 'hidden', display: 'grid', placeItems: 'center', 
          fontSize: 48, fontWeight: 'bold', color: '#fff', flexShrink: 0,
          boxShadow: '0 0 40px rgba(0, 212, 255, 0.2)'
        }}>
          {authorAvatar ? (
            <img src={authorAvatar} alt={authorName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            authorInitial
          )}
        </div>

        {/* 右侧信息 */}
        <div style={{ flex: 1 }}>
          {/* 名字 */}
          <h1 style={{ 
            fontSize: '3rem', 
            fontFamily: 'Syne, sans-serif', 
            fontWeight: 900, 
            color: '#fff', 
            marginBottom: 12,
            letterSpacing: '-0.02em'
          }}>
            {authorName}
          </h1>
          
          {/* 简介 */}
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', marginBottom: 24 }}>
            {authorBio}
          </p>
          
          {/* 数据栏 */}
          <div style={{ display: 'flex', gap: 32, fontSize: 14, color: 'var(--text-primary)', marginBottom: 32, fontFamily: 'Orbitron, sans-serif' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{items.length}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>作品</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{mockFollowers}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>粉丝</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{mockFollowing}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>关注</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{totalLikes}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>获赞</span>
            </div>
          </div>

          {/* 已关注按钮 */}
          <button style={{
            padding: '8px 32px',
            borderRadius: 100,
            background: 'transparent',
            border: '1px solid var(--border-glow)',
            color: 'var(--text-primary)',
            fontSize: 14,
            cursor: 'pointer',
            transition: '0.3s'
          }}>
            已关注
          </button>
        </div>
      </div>

      {/* 作品网格 */}
      <h2 style={{ fontSize: '2rem', fontFamily: 'Syne, sans-serif', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 32 }}>
        TA 的作品
      </h2>
      
      {items.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '80px 0', border: '1px dashed var(--border-subtle)', borderRadius: 20 }}>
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
                  <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>{item.title}</h3>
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