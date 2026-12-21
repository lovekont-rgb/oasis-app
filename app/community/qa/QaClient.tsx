'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { submitQuestion, submitReply } from './actions'
import { toast } from '@/app/components/Toast'

export default function QaClient({
  officialFaqs,
  userQuestions,
  replies,
}: {
  officialFaqs: any[]
  userQuestions: any[]
  replies: any[]
}) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)

  const [replyTarget, setReplyTarget] = useState<number | null>(null)
  const [replyText, setReplyText] = useState('')
  const [replyLoading, setReplyLoading] = useState(false)

  useEffect(() => {
    const hash = window.location.hash
    if (hash && hash.startsWith('#faq-')) {
      const element = document.getElementById(hash.replace('#', '')) as HTMLDetailsElement
      if (element) {
        element.open = true
        setTimeout(() => {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }, 100)
      }
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    const formData = new FormData(e.currentTarget)
    const res = await submitQuestion(formData)
    setLoading(false)
    if (res.success) {
      toast.success('提问已提交，等待管理员审核')
      setShowForm(false)
      router.refresh()
    } else {
      toast.error(res.error || '提交失败，请重试')
    }
  }

  const handleReplySubmit = async (e: React.FormEvent<HTMLFormElement>, questionId: number) => {
    e.preventDefault()
    if (!replyText.trim()) return toast.warning('请输入回复内容')
    setReplyLoading(true)
    const res = await submitReply(questionId, replyText)
    setReplyLoading(false)
    if (res.success) {
      toast.success('回复已提交，等待管理员审核')
      setReplyTarget(null)
      setReplyText('')
      router.refresh()
    } else {
      toast.error(res.error || '回复失败')
    }
  }

  const inputStyle = { width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white', marginBottom: '16px' }

  return (
    <div>
      <div style={{ marginBottom: '60px' }}>
        <h2 className="ui-section-title" style={{ marginTop: 0, marginBottom: '24px' }}>官方精选问答</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {officialFaqs.map((faq) => (
            <details key={faq.id} id={`faq-${faq.id}`} className="ui-card" style={{ padding: '16px 24px', cursor: 'pointer', scrollMarginTop: '100px' }}>
              <summary style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                {faq.question}
                <span style={{ color: 'var(--cyan)' }}>+</span>
              </summary>
              <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px dashed var(--border-subtle)', fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {faq.answer}
              </div>
            </details>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h2 className="ui-section-title" style={{ margin: 0 }}>用户最新提问 ({userQuestions.length})</h2>
        <button onClick={() => setShowForm(!showForm)} style={{ padding: '10px 24px', background: 'var(--cyan)', color: '#05070d', borderRadius: '100px', fontWeight: 'bold', border: 'none', cursor: 'pointer' }}>
          {showForm ? '取消提问' : '+ 发起提问'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="ui-card" style={{ padding: '32px', marginBottom: '40px', border: '1px solid var(--cyan)' }}>
          <div className="qa-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px' }}>您的称呼</label>
              <input name="user_name" required placeholder="请输入昵称" style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px' }}>问题标题</label>
              <input name="title" required placeholder="一句话描述您的问题" style={inputStyle} />
            </div>
          </div>
          <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px' }}>详细内容 (可附带报错信息)</label>
          <textarea name="content" required rows={4} placeholder="详细描述您遇到的卡点..." style={{ ...inputStyle, resize: 'vertical' }} />
          <button type="submit" disabled={loading} style={{ padding: '12px 32px', background: 'var(--cyan)', color: '#05070d', borderRadius: '8px', fontWeight: 'bold', border: 'none', cursor: 'pointer' }}>
            {loading ? '发布中...' : '确认发布'}
          </button>
        </form>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {userQuestions.map((q) => {
          const qReplies = replies.filter(r => r.question_id === q.id)
          return (
            <div key={q.id} id={`q-${q.id}`} className="ui-card" style={{ padding: '24px', scrollMarginTop: '100px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                <h3 style={{ fontSize: '18px', fontWeight: 'bold', color: 'var(--text-primary)' }}>{q.title}</h3>
                <span style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
                  {q.user_name}
                  {q.ip_location && q.ip_location !== '未知' ? ` · 来自 ${q.ip_location}` : ''}
                  {' · '}
                  {new Date(q.created_at).toLocaleDateString()}
                </span>
              </div>
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '20px', lineHeight: 1.6 }}>{q.content}</p>

              {q.admin_reply && (
                <div style={{ background: 'rgba(0, 212, 255, 0.05)', borderLeft: '3px solid var(--cyan)', padding: '16px', borderRadius: '0 8px 8px 0', marginBottom: '16px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--cyan)', fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>🛡️ OASIS 官方回复</span>
                  <p style={{ fontSize: '14px', color: 'var(--text-primary)', margin: 0 }}>{q.admin_reply}</p>
                </div>
              )}

              {qReplies.length > 0 && (
                <div style={{ marginBottom: '16px' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-dim)', marginBottom: '8px' }}>用户回复 ({qReplies.length})</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {qReplies.map((r) => (
                      <div key={r.id} style={{ padding: '12px 14px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginBottom: '4px' }}>
                          <span style={{ fontSize: '12px', color: 'var(--cyan)' }}>{r.user_name || '用户'}</span>
                          <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>{new Date(r.created_at).toLocaleDateString()}</span>
                        </div>
                        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0, whiteSpace: 'pre-wrap' }}>{r.content}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {replyTarget === q.id ? (
                <form onSubmit={(e) => handleReplySubmit(e, q.id)} style={{ marginTop: '12px' }}>
                  <textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    rows={3}
                    placeholder="写下你的回复..."
                    style={{ ...inputStyle, marginBottom: '12px', resize: 'vertical' }}
                  />
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button type="submit" disabled={replyLoading} style={{ padding: '8px 20px', background: 'var(--cyan)', color: '#05070d', borderRadius: '8px', fontWeight: 'bold', border: 'none', cursor: 'pointer' }}>
                      {replyLoading ? '提交中...' : '提交回复'}
                    </button>
                    <button type="button" onClick={() => { setReplyTarget(null); setReplyText('') }} style={{ padding: '8px 20px', background: 'transparent', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)', borderRadius: '8px', cursor: 'pointer' }}>
                      取消
                    </button>
                  </div>
                </form>
              ) : (
                <button onClick={() => { setReplyTarget(q.id); setReplyText('') }} style={{ padding: '8px 18px', background: 'rgba(0,212,255,0.1)', color: 'var(--cyan)', border: '1px solid rgba(0,212,255,0.3)', borderRadius: '100px', fontSize: '13px', cursor: 'pointer' }}>
                  回复这个问题
                </button>
              )}
            </div>
          )
        })}
        {userQuestions.length === 0 && <p style={{ color: 'var(--text-dim)' }}>暂无提问，快来抢占沙发！</p>}
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @media (max-width: 768px) {
          .qa-form-grid { grid-template-columns: 1fr !important; }
        }
      `}} />
    </div>
  )
}