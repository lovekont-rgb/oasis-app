'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { toast } from '@/app/components/Toast';

export default function DetailInteraction({
  portfolioId,
  initialLikes,
  initialDislikes,
  initialCollects,
  initialComments,
  userInteracts,
  currentUser,
}: {
  portfolioId: number;
  initialLikes: number;
  initialDislikes: number;
  initialCollects: number;
  initialComments: any[];
  userInteracts: any[];
  currentUser: any;
}) {
  const supabase = createClient();
  const router = useRouter();

  const [likes, setLikes] = useState(initialLikes);
  const [dislikes, setDislikes] = useState(initialDislikes);
  const [collects, setCollects] = useState(initialCollects);
  const [comments, setComments] = useState(initialComments);
  const [commentText, setCommentText] = useState('');
  const [saving, setSaving] = useState<'like' | 'dislike' | 'collect' | null>(null);

  const [interacts, setInteracts] = useState(() => {
    const map = { liked: false, disliked: false, collected: false };
    (userInteracts || []).forEach((i) => {
      if (i.type === 'like') map.liked = true;
      if (i.type === 'dislike') map.disliked = true;
      if (i.type === 'collect') map.collected = true;
    });
    return map;
  });

  const refreshState = async () => {
    const [{ data: rows }, { data: item }] = await Promise.all([
      currentUser
        ? supabase
            .from('portfolio_interactions')
            .select('type')
            .eq('portfolio_id', portfolioId)
            .eq('user_id', currentUser.id)
        : Promise.resolve({ data: [] as any[] }),
      supabase
        .from('portfolios')
        .select('likes_count, dislikes_count, collects_count')
        .eq('id', portfolioId)
        .single(),
    ]);

    const map = { liked: false, disliked: false, collected: false };
    (rows || []).forEach((i: any) => {
      if (i.type === 'like') map.liked = true;
      if (i.type === 'dislike') map.disliked = true;
      if (i.type === 'collect') map.collected = true;
    });
    setInteracts(map);

    if (item) {
      setLikes(item.likes_count || 0);
      setDislikes(item.dislikes_count || 0);
      setCollects(item.collects_count || 0);
    }
  };

  useEffect(() => {
    refreshState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portfolioId, currentUser?.id]);

  const handleInteract = async (type: 'like' | 'dislike' | 'collect') => {
    if (!currentUser) {
      toast.warning('请先登录再操作！');
      return;
    }
    if (saving) return;
    setSaving(type);

    try {
      const { data, error } = await supabase.rpc('toggle_portfolio_interaction', {
        p_portfolio_id: portfolioId,
        p_type: type,
      });

      if (error) {
        toast.error('操作失败：' + error.message);
      } else if (data) {
        setLikes(Number(data.likes_count) || 0);
        setDislikes(Number(data.dislikes_count) || 0);
        setCollects(Number(data.collects_count) || 0);
        setInteracts((prev) => ({
          ...prev,
          liked: type === 'like' ? !!data.active : type === 'dislike' ? false : prev.liked,
          disliked: type === 'dislike' ? !!data.active : type === 'like' ? false : prev.disliked,
          collected: type === 'collect' ? !!data.active : prev.collected,
        }));
      }
      await refreshState();
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || '操作异常');
      await refreshState();
    }

    setSaving(null);
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      toast.warning('请先登录再评论！');
      return;
    }
    if (!commentText.trim()) return;

    const newComment = {
      portfolio_id: portfolioId,
      user_id: currentUser.id,
      user_name: currentUser.email?.split('@')[0] || '用户',
      content: commentText.trim(),
    };

    const { data, error } = await supabase
      .from('portfolio_comments')
      .insert(newComment)
      .select()
      .single();

    if (error) {
      toast.error('评论失败：' + error.message);
      return;
    }

    setComments([data, ...comments]);
    setCommentText('');
    toast.success('评论发布成功');
  };

  return (
    <div className="ui-card" style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-around', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 20, marginBottom: 20 }}>
        <button
          type="button"
          onClick={() => handleInteract('like')}
          style={{
            background: 'none',
            border: 'none',
            cursor: saving ? 'wait' : 'pointer',
            color: interacts.liked ? 'var(--cyan)' : 'var(--text-secondary)',
            fontSize: 15,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            opacity: saving ? 0.6 : 1,
          }}
        >
          <span style={{ fontSize: 24 }}>{interacts.liked ? '❤️' : '🤍'}</span>
          {likes}
        </button>
        <button
          type="button"
          onClick={() => handleInteract('dislike')}
          style={{
            background: 'none',
            border: 'none',
            cursor: saving ? 'wait' : 'pointer',
            color: interacts.disliked ? 'var(--warn)' : 'var(--text-secondary)',
            fontSize: 15,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            opacity: saving ? 0.6 : 1,
          }}
        >
          <span style={{ fontSize: 24 }}>👎</span>
          {dislikes}
        </button>
        <button
          type="button"
          onClick={() => handleInteract('collect')}
          style={{
            background: 'none',
            border: 'none',
            cursor: saving ? 'wait' : 'pointer',
            color: interacts.collected ? 'var(--warn)' : 'var(--text-secondary)',
            fontSize: 15,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            opacity: saving ? 0.6 : 1,
          }}
        >
          <span style={{ fontSize: 24 }}>{interacts.collected ? '⭐' : '☆'}</span>
          {collects}
        </button>
      </div>

      <h4 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16, color: 'var(--text-primary)' }}>
        评论 ({comments.length})
      </h4>

      <form onSubmit={handleComment} style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <input
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          placeholder="写下你的评论..."
          style={{
            flex: 1,
            padding: '10px 14px',
            borderRadius: 8,
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-void)',
            color: 'var(--text-primary)',
            fontSize: 13,
            outline: 'none',
          }}
        />
        <button
          type="submit"
          style={{
            padding: '0 16px',
            borderRadius: 8,
            border: 'none',
            background: 'var(--cyan)',
            color: '#05070d',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          发送
        </button>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {comments.map((c) => (
          <div key={c.id} style={{ display: 'flex', gap: 12 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                background: 'var(--border-subtle)',
                display: 'grid',
                placeItems: 'center',
                color: 'var(--text-secondary)',
                fontSize: 12,
              }}
            >
              {c.user_name?.charAt(0).toUpperCase()}
            </div>
            <div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>{c.user_name}</div>
              <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>{c.content}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}