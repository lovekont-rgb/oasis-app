'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function PortfolioClient({
  initialPortfolios,
  userInteractions,
  currentUser,
}: {
  initialPortfolios: any[];
  userInteractions: any[];
  currentUser: any;
}) {
  const router = useRouter();
  const supabase = createClient();
  
  const [portfolios, setPortfolios] = useState(initialPortfolios);
  const [category, setCategory] = useState('全部');
  const [sort, setSort] = useState<'newest' | 'hottest'>('newest');

  const categories = ['全部', '作品集', '优秀作品', '兼职接单'];

  // 初始化互动状态
  const initialInteracts = useMemo(() => {
    const map: Record<number, { liked: boolean; disliked: boolean; collected: boolean }> = {};
    userInteractions.forEach((i) => {
      if (!map[i.portfolio_id]) map[i.portfolio_id] = { liked: false, disliked: false, collected: false };
      if (i.type === 'like') map[i.portfolio_id].liked = true;
      if (i.type === 'dislike') map[i.portfolio_id].disliked = true;
      if (i.type === 'collect') map[i.portfolio_id].collected = true;
    });
    return map;
  }, [userInteractions]);

  const [interacts, setInteracts] = useState(initialInteracts);

  // 筛选与排序
  const filtered = useMemo(() => {
    let list = [...portfolios];
    if (category !== '全部') {
      list = list.filter((p) => p.category === category);
    }
    if (sort === 'hottest') {
      list.sort((a, b) => b.likes_count - a.likes_count);
    } else {
      list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    return list;
  }, [portfolios, category, sort]);

  // 点赞/踩/收藏 交互
  const handleInteract = async (e: React.MouseEvent, id: number, type: 'like' | 'dislike' | 'collect') => {
    e.preventDefault();
    e.stopPropagation(); // 阻止冒泡，防止跳转详情页
    if (!currentUser) {
      alert('请先登录再操作！');
      return;
    }

    const stateKey = type === 'like' ? 'liked' : type === 'dislike' ? 'disliked' : 'collected';
    const isActive = interacts[id]?.[stateKey] || false;
    
    // 乐观更新前端状态
    const newInteracts = { ...interacts, [id]: { ...interacts[id], [stateKey]: !isActive } };
    if (type === 'like' && !isActive) newInteracts[id].disliked = false;
    if (type === 'dislike' && !isActive) newInteracts[id].liked = false;
    setInteracts(newInteracts);

    const newList = portfolios.map((p) => {
      if (p.id !== id) return p;
      const countKey = type === 'like' ? 'likes_count' : type === 'dislike' ? 'dislikes_count' : 'collects_count';
      return { ...p, [countKey]: Math.max(0, p[countKey] + (isActive ? -1 : 1)) };
    });
    setPortfolios(newList);

    // 写库
    if (isActive) {
      await supabase.from('portfolio_interactions').delete().eq('portfolio_id', id).eq('user_id', currentUser.id).eq('type', type);
    } else {
      await supabase.from('portfolio_interactions').insert({ portfolio_id: id, user_id: currentUser.id, type });
      if (type === 'like') await supabase.from('portfolio_interactions').delete().eq('portfolio_id', id).eq('user_id', currentUser.id).eq('type', 'dislike');
      if (type === 'dislike') await supabase.from('portfolio_interactions').delete().eq('portfolio_id', id).eq('user_id', currentUser.id).eq('type', 'like');
    }
  };

  // 点击头像或名字去作者主页（阻止冒泡）
  const goToAuthor = (e: React.MouseEvent, item: any) => {
    e.preventDefault();
    e.stopPropagation();
    const target = item.user_id || encodeURIComponent(item.author_name || '');
    if (target) router.push(`/portfolio/author/${target}`);
  };

  // 跳转去发布作品
  const handlePublish = () => {
    if (!currentUser) {
      router.push('/login');
    } else {
      router.push('/dashboard/portfolio');
    }
  };

  return (
    <>
      {/* 工具栏：左侧分类，右侧排序 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          {categories.map((c) => (
            <button key={c} onClick={() => setCategory(c)} style={{
              padding: '8px 24px', borderRadius: 100, fontSize: 14, cursor: 'pointer',
              border: `1px solid ${category === c ? 'var(--cyan)' : 'var(--border-subtle)'}`,
              background: category === c ? 'rgba(0, 212, 255, 0.1)' : 'transparent',
              color: category === c ? 'var(--cyan)' : 'var(--text-secondary)',
              fontWeight: category === c ? 'bold' : 'normal', transition: '0.2s'
            }}>{c}</button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <button onClick={() => setSort('newest')} style={{
             padding: '6px 20px', borderRadius: 100, fontSize: 13, cursor: 'pointer',
             border: `1px solid ${sort === 'newest' ? 'var(--cyan)' : 'var(--border-subtle)'}`,
             background: sort === 'newest' ? 'rgba(0, 212, 255, 0.1)' : 'transparent',
             color: sort === 'newest' ? 'var(--cyan)' : 'var(--text-secondary)',
             fontWeight: sort === 'newest' ? 'bold' : 'normal', transition: '0.2s'
          }}>最新</button>
          <button onClick={() => setSort('hottest')} style={{
             padding: '6px 20px', borderRadius: 100, fontSize: 13, cursor: 'pointer',
             border: `1px solid ${sort === 'hottest' ? 'var(--cyan)' : 'var(--border-subtle)'}`,
             background: sort === 'hottest' ? 'rgba(0, 212, 255, 0.1)' : 'transparent',
             color: sort === 'hottest' ? 'var(--cyan)' : 'var(--text-secondary)',
             fontWeight: sort === 'hottest' ? 'bold' : 'normal', transition: '0.2s'
          }}>最热</button>
        </div>
      </div>

      {/* 作品网格 */}
      {filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '80px 0', border: '1px dashed var(--border-subtle)', borderRadius: 20 }}>
          <div style={{ fontSize: 40, marginBottom: 16 }}>🎨</div>
          <p style={{ color: 'var(--text-secondary)' }}>该分类下暂无作品，去发布一个吧！</p>
        </div>
      ) : (
        <div className="ui-grid-3">
          {filtered.map((item) => (
            <div 
              key={item.id} 
              className="ui-card" 
              onClick={() => router.push(`/portfolio/${item.id}`)} 
              style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', height: '100%', cursor: 'pointer' }}
            >
              {/* 缩略图 */}
              <div style={{ position: 'relative', paddingTop: '65%', background: 'var(--bg-void)' }}>
                <img 
                  src={item.cover_url || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe'} 
                  alt={item.title} 
                  style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }} 
                />
              </div>

              {/* 文字信息 */}
              <div style={{ padding: '20px 20px 16px 20px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                <h3 style={{ fontSize: 18, fontFamily: 'Syne, sans-serif', fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {item.title}
                </h3>
                <p style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 16 }}>
                  {item.category}
                </p>
                
                {/* 底部作者与互动区 */}
                <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
                  
                  {/* 作者信息（点击去主页） */}
                  <div 
                    onClick={(e) => goToAuthor(e, item)} 
                    style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
                  >
                    <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg, var(--violet), var(--cyan))', overflow: 'hidden', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 'bold', color: '#fff' }}>
                      {item.author_avatar ? (
                        <img src={item.author_avatar} alt={item.author_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        item.author_name?.charAt(0).toUpperCase() || 'U'
                      )}
                    </div>
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)', transition: '0.2s' }} onMouseEnter={e => (e.target as HTMLElement).style.color = 'var(--cyan)'} onMouseLeave={e => (e.target as HTMLElement).style.color = 'var(--text-secondary)'}>
                      {item.author_name}
                    </span>
                  </div>

                  {/* 互动按钮 */}
                  <div style={{ display: 'flex', gap: 16, fontSize: 13, color: 'var(--text-dim)' }}>
                    <button 
                      onClick={(e) => handleInteract(e, item.id, 'like')} 
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: interacts[item.id]?.liked ? 'var(--cyan)' : 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: 4, transition: '0.2s' }}
                    >
                      {interacts[item.id]?.liked ? '❤️' : '🤍'} {item.likes_count || 0}
                    </button>
                    <button 
                      onClick={(e) => handleInteract(e, item.id, 'dislike')} 
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: interacts[item.id]?.disliked ? 'var(--warning)' : 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: 4, transition: '0.2s' }}
                    >
                      👎 {item.dislikes_count || 0}
                    </button>
                    <button 
                      onClick={(e) => handleInteract(e, item.id, 'collect')} 
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: interacts[item.id]?.collected ? 'var(--warning)' : 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: 4, transition: '0.2s' }}
                    >
                      {interacts[item.id]?.collected ? '⭐' : '☆'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 悬浮发布按钮 */}
      <button 
        onClick={handlePublish}
        style={{
          position: 'fixed', bottom: 60, right: 60, zIndex: 99,
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '14px 28px', borderRadius: 100, border: 'none',
          background: 'linear-gradient(135deg, #4ae0ff, var(--cyan))',
          color: '#05070d', fontWeight: 800, fontSize: 15, fontFamily: 'Syne, sans-serif',
          cursor: 'pointer', boxShadow: '0 10px 30px rgba(0, 212, 255, 0.4)',
          transition: 'all 0.3s ease'
        }}
        onMouseEnter={e => {
          e.currentTarget.style.transform = 'translateY(-4px)';
          e.currentTarget.style.boxShadow = '0 15px 40px rgba(0, 212, 255, 0.6)';
        }}
        onMouseLeave={e => {
          e.currentTarget.style.transform = 'translateY(0)';
          e.currentTarget.style.boxShadow = '0 10px 30px rgba(0, 212, 255, 0.4)';
        }}
      >
        <span style={{ fontSize: 18 }}>✨</span> 发布我的作品
      </button>
    </>
  );
}