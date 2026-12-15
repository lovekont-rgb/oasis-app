'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { approvePortfolio, rejectPortfolio, approveQuestion, rejectQuestion, approveReply, rejectReply } from './actions';
import { toast } from '@/app/components/Toast';

export default function ReviewClient({ 
  initialPortfolios, 
  initialQuestions,
  initialReplies,
}: { 
  initialPortfolios: any[], 
  initialQuestions: any[],
  initialReplies: any[],
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'portfolio' | 'question' | 'reply'>('portfolio');
  
  const [portfolios, setPortfolios] = useState(initialPortfolios);
  const [questions, setQuestions] = useState(initialQuestions);
  const [replies, setReplies] = useState(initialReplies);
  
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [loading, setLoading] = useState(false);

  const handleApprove = async (id: number, type: 'portfolio' | 'question') => {
    setLoading(true);
    const res = type === 'portfolio' ? await approvePortfolio(id) : await approveQuestion(id);
    setLoading(false);
    
    if (res.success) {
      if (type === 'portfolio') setPortfolios(prev => prev.filter(p => p.id !== id));
      else setQuestions(prev => prev.filter(q => q.id !== id));
      toast.success(type === 'portfolio' ? '作品已通过审核' : '提问已通过审核');
      router.refresh();
    } else {
      toast.error(res.error || '操作失败');
    }
  };

  const handleApproveReply = async (id: number) => {
    setLoading(true);
    const res = await approveReply(id);
    setLoading(false);
    if (res.success) {
      setReplies(prev => prev.filter(r => r.id !== id));
      toast.success('回复已通过审核');
      router.refresh();
    } else {
      toast.error(res.error || '操作失败');
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      toast.warning('必须填写驳回理由');
      return;
    }
    if (!rejectId || !tab) return;
    
    setLoading(true);
    const res = tab === 'portfolio' 
      ? await rejectPortfolio(rejectId, rejectReason)
      : tab === 'question'
        ? await rejectQuestion(rejectId, rejectReason)
        : await rejectReply(rejectId, rejectReason);
    setLoading(false);

    if (res.success) {
      if (tab === 'portfolio') setPortfolios(prev => prev.filter(p => p.id !== rejectId));
      else if (tab === 'question') setQuestions(prev => prev.filter(q => q.id !== rejectId));
      else setReplies(prev => prev.filter(r => r.id !== rejectId));
      setRejectId(null);
      setRejectReason('');
      toast.success(tab === 'portfolio' ? '作品已驳回' : tab === 'question' ? '提问已驳回' : '回复已驳回');
      router.refresh();
    } else {
      toast.error(res.error || '操作失败');
    }
  };

  const cardStyle: React.CSSProperties = {
    background: 'var(--surface-card)', border: '1px solid var(--border-subtle)', borderRadius: 12, padding: 20, marginBottom: 16
  };

  return (
    <>
      <div style={{ display: 'flex', gap: 16, marginBottom: 24, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 16, flexWrap: 'wrap' }}>
        <button onClick={() => setTab('portfolio')} style={{ padding: '8px 24px', borderRadius: 100, border: 'none', cursor: 'pointer', fontWeight: 'bold', background: tab === 'portfolio' ? 'var(--cyan)' : 'transparent', color: tab === 'portfolio' ? '#05070d' : 'var(--text-secondary)' }}>
          待审作品 ({portfolios.length})
        </button>
        <button onClick={() => setTab('question')} style={{ padding: '8px 24px', borderRadius: 100, border: 'none', cursor: 'pointer', fontWeight: 'bold', background: tab === 'question' ? 'var(--cyan)' : 'transparent', color: tab === 'question' ? '#05070d' : 'var(--text-secondary)' }}>
          待审提问 ({questions.length})
        </button>
        <button onClick={() => setTab('reply')} style={{ padding: '8px 24px', borderRadius: 100, border: 'none', cursor: 'pointer', fontWeight: 'bold', background: tab === 'reply' ? 'var(--cyan)' : 'transparent', color: tab === 'reply' ? '#05070d' : 'var(--text-secondary)' }}>
          待审回复 ({replies.length})
        </button>
      </div>

      {tab === 'portfolio' && (
        <div>
          {portfolios.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-dim)' }}>暂无待审作品</div>
          ) : (
            portfolios.map(item => (
              <div key={item.id} style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <h3 style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 8, color: 'var(--text-primary)' }}>{item.title}</h3>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>作者：{item.author_name} | 分类：{item.category}</p>
                    <p style={{ fontSize: 13, color: 'var(--text-dim)', whiteSpace: 'pre-wrap', maxWidth: 600 }}>{item.content}</p>
                  </div>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <button onClick={() => handleApprove(item.id, 'portfolio')} disabled={loading} style={{ padding: '6px 16px', borderRadius: 8, border: 'none', background: 'var(--green)', color: '#fff', cursor: 'pointer' }}>通过</button>
                    <button onClick={() => { setTab('portfolio'); setRejectId(item.id); }} style={{ padding: '6px 16px', borderRadius: 8, border: '1px solid var(--danger)', background: 'transparent', color: 'var(--danger)', cursor: 'pointer' }}>驳回</button>
                  </div>
                </div>
                {item.file_url && (
                  <div style={{ marginTop: 16 }}>
                    <a href={item.file_url} target="_blank" rel="noreferrer" style={{ color: 'var(--cyan)', fontSize: 13 }}>查看源文件 ↗</a>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'question' && (
        <div>
          {questions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-dim)' }}>暂无待审提问</div>
          ) : (
            questions.map(item => (
              <div key={item.id} style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <h3 style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 8, color: 'var(--text-primary)' }}>{item.title}</h3>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>提问者：{item.user_name} | IP：{item.ip_location || '未知'}</p>
                    <p style={{ fontSize: 13, color: 'var(--text-dim)', whiteSpace: 'pre-wrap', maxWidth: 600 }}>{item.content}</p>
                  </div>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <button onClick={() => handleApprove(item.id, 'question')} disabled={loading} style={{ padding: '6px 16px', borderRadius: 8, border: 'none', background: 'var(--green)', color: '#fff', cursor: 'pointer' }}>通过</button>
                    <button onClick={() => { setTab('question'); setRejectId(item.id); }} style={{ padding: '6px 16px', borderRadius: 8, border: '1px solid var(--danger)', background: 'transparent', color: 'var(--danger)', cursor: 'pointer' }}>驳回</button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'reply' && (
        <div>
          {replies.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-dim)' }}>暂无待审回复</div>
          ) : (
            replies.map(item => (
              <div key={item.id} style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <h3 style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 8, color: 'var(--text-primary)' }}>
                      回复：{item.question_title || '提问'}
                    </h3>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>回复者：{item.user_name || '用户'}</p>
                    <p style={{ fontSize: 13, color: 'var(--text-dim)', whiteSpace: 'pre-wrap', maxWidth: 600 }}>{item.content}</p>
                  </div>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <button onClick={() => handleApproveReply(item.id)} disabled={loading} style={{ padding: '6px 16px', borderRadius: 8, border: 'none', background: 'var(--green)', color: '#fff', cursor: 'pointer' }}>通过</button>
                    <button onClick={() => { setTab('reply'); setRejectId(item.id); }} style={{ padding: '6px 16px', borderRadius: 8, border: '1px solid var(--danger)', background: 'transparent', color: 'var(--danger)', cursor: 'pointer' }}>驳回</button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {rejectId && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', zIndex: 99999, display: 'grid', placeItems: 'center' }}>
          <div style={{ background: 'var(--bg-void)', border: '1px solid var(--border-subtle)', borderRadius: 16, padding: 24, width: '100%', maxWidth: 400 }}>
            <h3 style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 16, color: 'var(--text-primary)' }}>填写驳回理由</h3>
            <textarea 
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              rows={4}
              placeholder="例如：图片质量不达标 / 涉及违规内容..."
              style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid var(--border-subtle)', background: 'rgba(0,0,0,0.2)', color: 'var(--text-primary)', marginBottom: 16, outline: 'none' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button onClick={() => { setRejectId(null); setRejectReason(''); }} style={{ padding: '8px 16px', border: 'none', background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer' }}>取消</button>
              <button onClick={handleReject} disabled={loading} style={{ padding: '8px 16px', border: 'none', borderRadius: 8, background: 'var(--danger)', color: '#fff', cursor: 'pointer' }}>确认驳回</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}