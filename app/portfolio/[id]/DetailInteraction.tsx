'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { toast } from '@/app/components/Toast';
import { createPortfolioComment, deletePortfolioComment } from './commentActions';

const MAX_COMMENT_LENGTH = 200;
const RATE_LIMIT_SECONDS = 15;

const SENSITIVE_WORDS = [
  '赌博', '博彩', '色情', '裸聊', '约炮', '代孕', '办证', '发票',
  '加微信', '加V', '加v', 'vx', 'VX', 'QQ群', '代刷', '刷单',
  '兼职日结', '日赚', '躺赚', '傻逼', '操你', '草泥马', '妈的',
  'fuck', 'shit', 'http://', 'https://', 'www.',
];

function containsSensitiveWord(text: string) {
  const lower = text.toLowerCase();
  return SENSITIVE_WORDS.some((w) => lower.includes(w.toLowerCase()));
}

export default function DetailInteraction({
  portfolioId,
  initialLikes,
  initialDislikes,
  initialCollects,
  initialComments,
  userInteracts,
  currentUser,
  isAdmin = false,
}: {
  portfolioId: number;
  initialLikes: number;
  initialDislikes: number;
  initialCollects: number;
  initialComments: any[];
  userInteracts: any[];
  currentUser: any;
  isAdmin?: boolean;
}) {
  const supabase = createClient();
  const router = useRouter();

  const [likes, setLikes] = useState(initialLikes);
  const [dislikes, setDislikes] = useState(initialDislikes);
  const [collects, setCollects] = useState(initialCollects);
  const [comments, setComments] = useState(initialComments);
  const [commentText, setCommentText] = useState('');
  const [saving, setSaving] = useState<'like' | 'dislike' | 'collect' | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const [interacts, setInteracts] = useState(() => {
    const map = { liked: false, disliked: false, collected: false };
    (userInteracts || []).forEach((i) => {
      if (i.type === 'like') map.liked = true;
      if (i.type === 'dislike') map.disliked = true;
      if (i.type === 'collect') map.collected = true;
    });
    return map;
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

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
    if (submittingComment) return;
    if (cooldown > 0) {
      toast.warning(`评论太频繁，请 ${cooldown} 秒后再试`);
      return;
    }

    const trimmed = commentText.trim();
    if (!trimmed) {
      toast.warning('评论内容不能为空');
      return;
    }
    if (trimmed.length > MAX_COMMENT_LENGTH) {
      toast.error(`评论不能超过 ${MAX_COMMENT_LENGTH} 字`);
      return;
    }
    if (containsSensitiveWord(trimmed)) {
      toast.error('评论包含敏感词或外链，请修改后再发');
      return;
    }

    setSubmittingComment(true);
    try {
      const res = await createPortfolioComment(portfolioId, trimmed);
      if (!res.success) {
        toast.error(res.error || '评论失败');
        return;
      }

      setComments([res.comment, ...comments]);
      setCommentText('');
      setCooldown(RATE_LIMIT_SECONDS);
      toast.success('评论发布成功');
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || '评论失败，请重试');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    if (deletingId) return;
    if (!window.confirm('确定要删除这条评论吗？')) return;

    setDeletingId(commentId);
    try {
      const res = await deletePortfolioComment(commentId);
      if (!res.success) {
        toast.error(res.error || '删除失败');
        return;
      }
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      toast.success('评论已删除');
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || '删除失败，请重试');
    } finally {
      setDeletingId(null);
    }
  };

  const canSubmit = !!currentUser && !submittingComment && cooldown === 0 && commentText.trim().length > 0;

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

      <form onSubmit={handleComment} style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={commentText}
            onChange={(e) => setCommentText(e.target.value.slice(0, MAX_COMMENT_LENGTH))}
            maxLength={MAX_COMMENT_LENGTH}
            placeholder="写下你的评论（最多 200 字，禁止敏感词和外链）..."
            disabled={submittingComment}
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
            disabled={!canSubmit}
            style={{
              padding: '0 16px',
              borderRadius: 8,
              border: 'none',
              background: 'var(--cyan)',
              color: '#05070d',
              fontWeight: 700,
              cursor: canSubmit ? 'pointer' : 'not-allowed',
              opacity: canSubmit ? 1 : 0.5,
              whiteSpace: 'nowrap',
            }}
          >
            {submittingComment ? '发送中...' : cooldown > 0 ? `${cooldown}s` : '发送'}
          </button>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
          <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>
            文明评论，禁止广告、外链和敏感词；发送后需间隔 {RATE_LIMIT_SECONDS} 秒。
          </span>
          <span style={{ fontSize: 11, color: commentText.length >= MAX_COMMENT_LENGTH ? 'var(--warn)' : 'var(--text-dim)' }}>
            {commentText.length}/{MAX_COMMENT_LENGTH}
          </span>
        </div>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {comments.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-dim)', textAlign: 'center', padding: '16px 0' }}>
            暂无评论，来抢沙发吧。
          </div>
        ) : (
          comments.map((c) => {
            const canDelete = isAdmin || (currentUser && currentUser.id === c.user_id);
            const isDeleting = deletingId === c.id;

            return (
              <div key={c.id} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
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
                    flexShrink: 0,
                  }}
                >
                  {c.user_name?.charAt(0).toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{c.user_name}</span>
                      {isAdmin && (
                        <span
                          style={{
                            fontSize: 10,
                            padding: '1px 6px',
                            borderRadius: 100,
                            border: '1px solid rgba(255, 215, 0, 0.4)',
                            color: '#ffd700',
                          }}
                        >
                          管理员可删
                        </span>
                      )}
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(c.id)}
                        disabled={isDeleting}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#ff4444',
                          fontSize: 12,
                          cursor: isDeleting ? 'not-allowed' : 'pointer',
                          opacity: isDeleting ? 0.5 : 1,
                          padding: 0,
                        }}
                      >
                        {isDeleting ? '删除中...' : '删除'}
                      </button>
                    )}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-primary)', wordBreak: 'break-word' }}>{c.content}</div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}