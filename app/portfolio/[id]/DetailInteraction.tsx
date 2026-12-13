'use client';

import { useState } from 'react';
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
  
  const [likes, setLikes] = useState(initialLikes);
  const [dislikes, setDislikes] = useState(initialDislikes);
  const [collects, setCollects] = useState(initialCollects);
  const [comments, setComments] = useState(initialComments);
  const [commentText, setCommentText] = useState('');

  const [interacts, setInteracts] = useState(() => {
    const map = { liked: false, disliked: false, collected: false };
    userInteracts.forEach((i) => {
      if (i.type === 'like') map.liked = true;
      if (i.type === 'dislike') map.disliked = true;
      if (i.type === 'collect') map.collected = true;
    });
    return map;
  });

  const handleInteract = async (type: 'like' | 'dislike' | 'collect') => {
    if (!currentUser) {
      toast.warning('请先登录再操作！');
      return;
    }

    const stateKey = type === 'like' ? 'liked' : type === 'dislike' ? 'disliked' : 'collected';
    const isActive = interacts[stateKey];

    const newInteracts = { ...interacts, [stateKey]: !isActive };
    if (type === 'like' && !isActive) newInteracts.disliked = false;
    if (type === 'dislike' && !isActive) newInteracts.liked = false;
    setInteracts(newInteracts);

    if (type === 'like') setLikes(l => Math.max(0, l + (isActive ? -1 : 1)));
    if (type === 'dislike') setDislikes(l => Math.max(0, l + (isActive ? -1 : 1)));
    if (type === 'collect') setCollects(l => Math.max(0, l + (isActive ? -1 : 1)));

    if (isActive) {
      await supabase.from('portfolio_interactions').delete().eq('portfolio_id', portfolioId).eq('user_id', currentUser.id).eq('type', type);
    } else {
      await supabase.from('portfolio_interactions').insert({ portfolio_id: portfolioId, user_id: currentUser.id, type });
      if (type === 'like') await supabase.from('portfolio_interactions').delete().eq('portfolio_id', portfolioId).eq('user_id', currentUser.id).eq('type', 'dislike');
      if (type === 'dislike') await supabase.from('portfolio_interactions').delete().eq('portfolio_id', portfolioId).eq('user_id', currentUser.id).eq('type', 'like');
    }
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

    const { data, error } = await supabase.from('portfolio_comments').insert(newComment).select().single();
    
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
        <button onClick={() => handleInteract('like')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: interacts.liked ? 'var(--cyan)' : 'var(--text-secondary)', fontSize: 15, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 24 }}>{interacts.liked ? '❤️' : '🤍'}</span>
          {likes}
        </button>
        <button onClick={() => handleInteract('dislike')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: interacts.disliked ? 'var(--warning)' : 'var(--text-secondary)', fontSize: 15, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 24 }}>👎</span>
          {dislikes}
        </button>
        <button onClick={() => handleInteract('collect')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: interacts.collected ? 'var(--warning)' : 'var(--text-secondary)', fontSize: 15, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 24 }}>{interacts.collected ? '⭐' : '☆'}</span>
          {collects}
        </button>
      </div>

      <h4 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16, color: 'var(--text-primary)' }}>评论 ({comments.length})</h4>
      
      <form onSubmit={handleComment} style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <input 
          value={commentText} 
          onChange={e => setCommentText(e.target.value)} 
          placeholder="写下你的评论..." 
          style={{ flex: 1, padding: '10px 14px', borderRadius: 8, border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'var(--text-primary)', fontSize: 13, outline: 'none' }}
        />
        <button type="submit" style={{ padding: '0 16px', borderRadius: 8, border: 'none', background: 'var(--cyan)', color: '#05070d', fontWeight: 700, cursor: 'pointer' }}>发送</button>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {comments.map(c => (
          <div key={c.id} style={{ display: 'flex', gap: 12 }}>
            <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--border-subtle)', display: 'grid', placeItems: 'center', color: 'var(--text-secondary)', fontSize: 12 }}>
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