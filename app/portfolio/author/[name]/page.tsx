import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';

export const instant = false;

export default async function AuthorPage(props: { params: Promise<{ name: string }> }) {
  const params = await props.params;
  const routeParam = decodeURIComponent(params.name || '');
  const supabase = await createClient();

  // 1. 判断传进来的是不是一长串 UUID（比如 ba840ed2-cd00...）
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(routeParam);

  let profile = null;
  let items: any[] = [];

  try {
    // 2. 精准查询用户档案
    if (isUUID) {
      const { data } = await supabase.from('profiles').select('*').eq('id', routeParam).maybeSingle();
      profile = data;
    } else {
      const { data } = await supabase.from('profiles').select('*').eq('username', routeParam).maybeSingle();
      profile = data;
    }

    // 3. 查询作品
    if (profile) {
      // 查到了真实用户，按真实的 UUID 查作品
      const { data } = await supabase
        .from('portfolios')
        .select('*')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false });
      items = data || [];
    } 
    
    // 如果没查到用户，或者按 ID 没查出作品，试着按传入的文字/ID 当作者名查一次兜底
    if (items.length === 0) {
      const { data } = await supabase
        .from('portfolios')
        .select('*')
        .eq('author_name', routeParam)
        .order('created_at', { ascending: false });
      if (data) items = data;
    }
  } catch (err) {
    console.error('查询作者信息失败:', err);
  }

  // 4. 确定最终展示的内容
  // 如果查到了用户，就显示用户的真实用户名；否则显示传进来的参数
  const displayName = profile?.username || (isUUID ? '匿名创作者' : routeParam) || '匿名创作者';
  const displayBio = profile?.bio || '热爱AIGC';
  const displayAvatar = profile?.avatar_url || null;
  
  // 计算获赞数
  const totalLikes = items.reduce((sum, item) => sum + (item.likes_count || 0), 0);

  return (
    <main className="page-container" style={{ paddingTop: 120, paddingBottom: 80 }}>
      
      <div className="ui-badge" style={{ marginBottom: 24 }}>
        <span className="ui-badge-dot" />
        AUTHOR PROFILE
      </div>

      {/* 个人名片（高度还原设计图） */}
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
        {/* 头像 */}
        <div style={{ 
          width: 120, height: 120, borderRadius: '50%', 
          background: 'linear-gradient(135deg, var(--violet), var(--cyan))', 
          overflow: 'hidden', display: 'grid', placeItems: 'center', 
          fontSize: 48, fontWeight: 'bold', color: '#fff', flexShrink: 0,
          boxShadow: '0 0 40px rgba(0, 212, 255, 0.2)'
        }}>
          {displayAvatar ? (
            <img src={displayAvatar} alt={displayName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            displayName.charAt(0).toUpperCase()
          )}
        </div>

        {/* 信息区 */}
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: '3rem', fontFamily: 'Syne, sans-serif', fontWeight: 900, color: '#fff', marginBottom: 12, letterSpacing: '-0.02em' }}>
            {displayName}
          </h1>
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', marginBottom: 24 }}>
            {displayBio}
          </p>
          
          {/* 数据栏 */}
          <div style={{ display: 'flex', gap: 32, fontSize: 14, color: 'var(--text-primary)', marginBottom: 32, fontFamily: 'Orbitron, sans-serif' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{items.length}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>作品</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>1</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>粉丝</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>0</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>关注</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{totalLikes}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>获赞</span>
            </div>
          </div>

          <button style={{ padding: '8px 32px', borderRadius: 100, background: 'transparent', border: '1px solid var(--border-glow)', color: 'var(--text-primary)', fontSize: 14, cursor: 'pointer', transition: '0.3s' }}>
            已关注
          </button>
        </div>
      </div>

      {/* 作品列表 */}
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
                  <div style={{ display: 'flex', gap: 12, fontSize: 13, color: 'var(--text-dim)' }}>
                    <span>❤️ {item.likes_count || 0}</span>
                    <span>⭐ {item.collects_count || 0}</span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}