'use client';

import { useState, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { toast } from '@/app/components/Toast';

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
  const [saving, setSaving] = useState<Record<number, boolean>>({});

  const categories = ['全部', '作品集', '优秀作品', '兼职接单'];

  const initialInteracts = useMemo(() => {
    const map: Record<number, { liked: boolean; disliked: boolean; collected: boolean }> = {};
    (userInteractions || []).forEach((i) => {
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
      list.sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0));
    } else {
      list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    return list;
  }, [portfolios, category, sort]);

  const handleInteract = async (
    e: React.MouseEvent,
    id: number,
    type: 'like' | 'dislike' | 'collect'
  ) => {
    e.preventDefault();
    e.stopPropagation();

    if (!currentUser) {
      toast.warning('请先登录再操作！');
      return;
    }
    if (saving[id]) return;

    setSaving((prev) => ({ ...prev, [id]: true }));

    try {
      const { data, error } = await supabase.rpc('toggle_portfolio_interaction', {
        p_portfolio_id: id,
        p_type: type,
      });

      if (error) {
        toast.error('操作失败：' + error.message);
      } else if (data) {
        setPortfolios((prev) =>
          prev.map((p) =>
            p.id === id
              ? {
                  ...p,
                  likes_count: Number(data.likes_count) || 0,
                  dislikes_count: Number(data.dislikes_count) || 0,
                  collects_count: Number(data.collects_count) || 0,
                }
              : p
          )
        );

        setInteracts((prev) => {
          const cur = prev[id] || { liked: false, disliked: false, collected: false };
          return {
            ...prev,
            [id]: {
              liked: type === 'like' ? !!data.active : type === 'dislike' ? false : cur.liked,
              disliked: type === 'dislike' ? !!data.active : type === 'like' ? false : cur.disliked,
              collected: type === 'collect' ? !!data.active : cur.collected,
            },
          };
        });

        router.refresh();
      }
    } catch (err: any) {
      toast.error(err?.message || '操作异常，请重试');
    } finally {
      setSaving((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const handlePublish = () => {
    if (!currentUser) {
      router.push('/login');
    } else {
      router.push('/dashboard/portfolio');
    }
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              style={{
                padding: '8px 24px',
                borderRadius: 100,
                fontSize: 14,
                cursor: 'pointer',
                border: `1px solid ${category === c ? 'var(--cyan)' : 'var(--border-subtle)'}`,
                background: category === c ? 'rgba(0, 212, 255, 0.1)' : 'transparent',
                color: category === c ? 'var(--cyan)' : 'var(--text-secondary)',
                fontWeight: category === c ? 'bold' : 'normal',
                transition: '0.2s',
              }}
            >
              {c}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <button
            onClick={() => setSort('newest')}
            style={{
              padding: '6px 20px',
              borderRadius: 100,
              fontSize: 13,
              cursor: 'pointer',
              border: `1px solid ${sort === 'newest' ? 'var(--cyan)' : 'var(--border-subtle)'}`,
              background: sort === 'newest' ? 'rgba(0, 212, 255, 0.1)' : 'transparent',
              color: sort === 'newest' ? 'var(--cyan)' : 'var(--text-secondary)',
              fontWeight: sort === 'newest' ? 'bold' : 'normal',
              transition: '0.2s',
            }}
          >
            最新
          </button>
          <button
            onClick={() => setSort('hottest')}
            style={{
              padding: '6px 20px',
              borderRadius: 100,
              fontSize: 13,
              cursor: 'pointer',
              border: `1px solid ${sort === 'hottest' ? 'var(--cyan)' : 'var(--border-subtle)'}`,
              background: sort === 'hottest' ? 'rgba(0, 212, 255, 0.1)' : 'transparent',
              color: sort === 'hottest' ? 'var(--cyan)' : 'var(--text-secondary)',
              fontWeight: sort === 'hottest' ? 'bold' : 'normal',
              transition: '0.2s',
            }}
          >
            最热
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '80px 0', border: '1px dashed var(--border-subtle)', borderRadius: 20 }}>
          <div style={{ fontSize: 40, marginBottom: 16 }}>🎨</div>
          <p style={{ color: 'var(--text-secondary)' }}>该分类下暂无作品，去发布一个吧！</p>
        </div>
      ) : (
        <div className="ui-grid-3">
          {filtered.map((item) => {
            const fallbackTarget = item.author_name || String(item.id);
            const authorHref = item.user_id
              ? `/user/${item.user_id}`
              : `/portfolio/author/${encodeURIComponent(fallbackTarget)}`;
            const itemSaving = !!saving[item.id];

            return (
              <div
                key={item.id}
                className="ui-card"
                onClick={() => router.push(`/portfolio/${item.id}`)}
                style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', height: '100%', cursor: 'pointer' }}
              >
                <div style={{ position: 'relative', paddingTop: '65%', background: 'var(--bg-void)' }}>
                  <Image
                    src={item.cover_url || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe'}
                    alt={item.title}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    style={{ objectFit: 'cover' }}
                  />
                </div>

                <div style={{ padding: '20px 20px 16px 20px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                  <h3 style={{ fontSize: 18, fontFamily: 'Syne, sans-serif', fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.title}
                  </h3>
                  <p style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 16 }}>
                    {item.category}
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }} onClick={(e) => e.stopPropagation()}>
                    {item.tags?.map((tag: string) => (
                      <Link
                        key={tag}
                        href={`/search?q=${encodeURIComponent(tag)}`}
                        style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '100px', background: 'rgba(0,212,255,0.05)', color: 'var(--cyan)', textDecoration: 'none', border: '1px solid rgba(0,212,255,0.2)' }}
                      >
                        # {tag}
                      </Link>
                    ))}
                  </div>
                  <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
                    <Link
                      href={authorHref}
                      onClick={(e) => e.stopPropagation()}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', cursor: 'pointer' }}
                    >
                      <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg, var(--violet), var(--cyan))', overflow: 'hidden', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 'bold', color: '#fff' }}>
                        {item.author_avatar ? (
                          <Image
                            src={item.author_avatar}
                            alt={item.author_name}
                            width={28}
                            height={28}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          item.author_name?.charAt(0).toUpperCase() || 'U'
                        )}
                      </div>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        {item.author_name || '匿名'}
                      </span>
                    </Link>

                    <div style={{ display: 'flex', gap: 16, fontSize: 13, color: 'var(--text-dim)' }}>
                      <button
                        type="button"
                        onClick={(e) => handleInteract(e, item.id, 'like')}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: itemSaving ? 'wait' : 'pointer',
                          color: interacts[item.id]?.liked ? 'var(--cyan)' : 'var(--text-dim)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                          transition: '0.2s',
                          opacity: itemSaving ? 0.6 : 1,
                        }}
                      >
                        {interacts[item.id]?.liked ? '❤️' : '🤍'} {item.likes_count || 0}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleInteract(e, item.id, 'dislike')}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: itemSaving ? 'wait' : 'pointer',
                          color: interacts[item.id]?.disliked ? 'var(--warn)' : 'var(--text-dim)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                          transition: '0.2s',
                          opacity: itemSaving ? 0.6 : 1,
                        }}
                      >
                        👎 {item.dislikes_count || 0}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleInteract(e, item.id, 'collect')}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: itemSaving ? 'wait' : 'pointer',
                          color: interacts[item.id]?.collected ? 'var(--warn)' : 'var(--text-dim)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                          transition: '0.2s',
                          opacity: itemSaving ? 0.6 : 1,
                        }}
                      >
                        {interacts[item.id]?.collected ? '⭐' : '☆'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <button
        onClick={handlePublish}
        style={{
          position: 'fixed',
          bottom: 60,
          right: 60,
          zIndex: 99,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '14px 28px',
          borderRadius: 100,
          border: 'none',
          background: 'linear-gradient(135deg, #4ae0ff, var(--cyan))',
          color: '#05070d',
          fontWeight: 800,
          fontSize: 15,
          fontFamily: 'Syne, sans-serif',
          cursor: 'pointer',
          boxShadow: '0 10px 30px rgba(0, 212, 255, 0.4)',
          transition: 'all 0.3s ease',
        }}
      >
        <span style={{ fontSize: 18 }}>✨</span> 发布我的作品
      </button>
    </>
  );
}