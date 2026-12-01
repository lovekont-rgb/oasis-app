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

  const handleInteract = async (e: React.MouseEvent, id: number, type: 'like' | 'dislike' | 'collect') => {
    e.preventDefault();
    e.stopPropagation();
    if (!currentUser) {
      alert('请先登录再操作！');
      return;
    }

    const stateKey = type === 'like' ? 'liked' : type === 'dislike' ? 'disliked' : 'collected';
    const isActive = interacts[id]?.[stateKey] || false;
    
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

    if (isActive) {
      await supabase.from('portfolio_interactions').delete().eq('portfolio_id', id).eq('user_id', currentUser.id).eq('type', type);
    } else {
      await supabase.from('portfolio_interactions').insert({ portfolio_id: id, user_id: currentUser.id, type });
      if (type === 'like') await supabase.from('portfolio_interactions').delete().eq('portfolio_id', id).eq('user_id', currentUser.id).eq('type', 'dislike');
      if (type === 'dislike') await supabase.from('portfolio_interactions').delete().eq('portfolio_id', id).eq('user_id', currentUser.id).eq('type', 'like');
    }
  };

  const goToAuthor = (e: React.MouseEvent, item: any) => {
    e.stopPropagation();
    const target = item.user_id || encodeURIComponent(item.author_name || '');
    if (target) router.push(`/portfolio/author/${target}`);
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          {categories.map((c) => (
            <button key={c} onClick={() => setCategory(c)} style={{
              padding: '8px 16px', borderRadius: 100, fontSize: 13, cursor: 'pointer',
              border: `1px solid ${category === c ? 'var(--cyan)' : 'var(--border-subtle)'}`,
              background: category === c ? 'var(--cyan)' : 'transparent',
              color: category === c ? '#05070d' : 'var(--text-secondary)',
              fontWeight: category === c ? 'bold' : 'normal', transition: '0.2s'
            }}>{c}</button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => setSort('newest')} style={{ background: 'none', border: 'none', color: sort === 'newest' ? 'var(--cyan)' : 'var(--text-dim)', fontSize: 13, cursor: 'pointer' }}>最新</button>
          <span style={{ color: 'var(--border-subtle)' }}>|</span>
          <button onClick={() => setSort('hottest')} style={{ background: 'none', border: 'none', color: sort === 'hottest' ? 'var(--cyan)' : 'var(--text-dim)', fontSize: 13, cursor: 'pointer' }}>最热</button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '80px 0', border: '1px dashed var(--border-subtle)', borderRadius: 20 }}>
          <div style={{ fontSize: 40, marginBottom: 16 }}>🎨</div>
          <p style={{ color: 'var(--text-secondary)' }}>该分类下暂无作品，去发布一个吧！</p>
        </div>
      ) : (
        <div className="ui-grid-3">
          {filtered.map((item) => (
            <div key={item.id} className="ui-card" onClick={() => router.push(`/portfolio/${item.id}`)} style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', height: '100%', cursor: 'pointer' }}>
              <div style={{ position: 'relative', paddingTop: '60%', background: 'var(--bg-void)' }}>
                <img src={item.cover_url || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe'} alt={item.title} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
              <div style={{ padding: 20, display: 'flex', flexDirection: 'column', flex: 1 }}>
                <h3 style={{ fontSize: 16, fontFamily: 'Syne, sans-serif', fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)' }}>{item.title}</h3>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{item.content}</p>
                
                <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
                  {/* 点击作者跳主页 */}
                  <div onClick={(e) => goToAuthor(e, item)} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                    <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg, var(--violet), var(--cyan))', overflow: 'hidden', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 'bold', color: '#fff' }}>
                      {item.author_avatar ? (
                        <img src={item.author_avatar} alt={item.author_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        item.author_name?.charAt(0).toUpperCase() || 'U'
                      )}
                    </div>
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500, textDecoration: 'underline', textDecorationColor: 'transparent' }} onMouseEnter={e => (e.target as HTMLElement).style.textDecorationColor = 'var(--cyan)'} onMouseLeave={e => (e.target as HTMLElement).style.textDecorationColor = 'transparent'}>
                      {item.author_name}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 12, fontSize: 13, color: 'var(--text-dim)' }}>
                    <button onClick={(e) => handleInteract(e, item.id, 'like')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: interacts[item.id]?.liked ? 'var(--cyan)' : 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: 4 }}>
                      {interacts[item.id]?.liked ? '❤️' : '🤍'} {item.likes_count}
                    </button>
                    <button onClick={(e) => handleInteract(e, item.id, 'dislike')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: interacts[item.id]?.disliked ? 'var(--warning)' : 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: 4 }}>
                      👎 {item.dislikes_count}
                    </button>
                    <button onClick={(e) => handleInteract(e, item.id, 'collect')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: interacts[item.id]?.collected ? 'var(--warning)' : 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: 4 }}>
                      {interacts[item.id]?.collected ? '⭐' : '☆'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}