'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from '@/app/components/Toast'
import { saveBaseTemplate, deleteBaseTemplate } from './actions'

export default function PromptsClient({ initialPrompts }: { initialPrompts: any[] }) {
  const router = useRouter()
  const [prompts, setPrompts] = useState(initialPrompts)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('基础模板')
  const [model, setModel] = useState('')
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(false)

  const resetForm = () => {
    setEditingId(null)
    setTitle('')
    setCategory('基础模板')
    setModel('')
    setContent('')
  }

  const handleEdit = (item: any) => {
    setEditingId(item.id)
    setTitle(item.title || '')
    setCategory(item.category || '基础模板')
    setModel(item.model || '')
    setContent(item.content || '')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return

    setLoading(true)
    try {
      const res = await saveBaseTemplate({
        id: editingId || undefined,
        title,
        category,
        model,
        content,
      })

      if (!res.success) {
        toast.error(res.error || '保存失败')
        return
      }

      toast.success(editingId ? '基础模板已更新' : '基础模板已发布')
      resetForm()
      router.refresh()
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!window.confirm('确定要删除这个基础模板吗？')) return

    const res = await deleteBaseTemplate(id)
    if (!res.success) {
      toast.error(res.error || '删除失败')
      return
    }

    setPrompts((prev) => prev.filter((p) => p.id !== id))
    if (editingId === id) resetForm()
    toast.success('基础模板已删除')
    router.refresh()
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: '32px' }}>
      <div className="ui-card" style={{ height: 'fit-content' }}>
        <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', color: 'var(--cyan)' }}>
          {editingId ? '编辑基础模板' : '新增基础模板'}
        </h3>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ fontSize: '13px', display: 'block', marginBottom: '6px' }}>标题</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="例如：模板 01 · 结构化写作 Prompt"
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }}
            />
          </div>

          <div>
            <label style={{ fontSize: '13px', display: 'block', marginBottom: '6px' }}>分类</label>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="writing / image / video / agent"
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }}
            />
          </div>

          <div>
            <label style={{ fontSize: '13px', display: 'block', marginBottom: '6px' }}>适用模型</label>
            <input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="ChatGPT / Claude / Midjourney"
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }}
            />
          </div>

          <div>
            <label style={{ fontSize: '13px', display: 'block', marginBottom: '6px' }}>模板内容</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
              rows={8}
              placeholder="输入基础模板的具体内容..."
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white', resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              type="submit"
              disabled={loading}
              style={{ flex: 1, padding: '12px', background: 'var(--cyan)', color: '#05070d', borderRadius: '8px', fontWeight: 'bold', cursor: loading ? 'not-allowed' : 'pointer', border: 'none', opacity: loading ? 0.6 : 1 }}
            >
              {loading ? '保存中...' : editingId ? '保存修改' : '确认发布'}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                style={{ padding: '12px 16px', background: 'transparent', color: 'var(--text-secondary)', borderRadius: '8px', border: '1px solid var(--border-subtle)', cursor: 'pointer' }}
              >
                取消编辑
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="ui-card">
        <h3 style={{ fontSize: '1.2rem', marginBottom: '20px' }}>
          当前基础模板 ({prompts.length})
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {prompts.map((item) => (
            <div
              key={item.id}
              style={{
                padding: '16px',
                background: 'var(--bg-void)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0 }}>
                  <h4 style={{ fontWeight: 'bold', marginBottom: '4px', color: 'var(--text-primary)' }}>{item.title}</h4>
                  <div style={{ fontSize: '12px', color: 'var(--text-dim)', marginBottom: '8px' }}>
                    {item.category || '基础模板'} {item.model ? `· ${item.model}` : ''}
                  </div>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', margin: 0 }}>
                    {item.content}
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => handleEdit(item)}
                    style={{ background: 'rgba(0,212,255,0.1)', border: '1px solid rgba(0,212,255,0.3)', color: 'var(--cyan)', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px' }}
                  >
                    编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    style={{ background: 'transparent', border: '1px solid #ff4444', color: '#ff4444', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px' }}
                  >
                    删除
                  </button>
                </div>
              </div>
            </div>
          ))}

          {prompts.length === 0 && (
            <p style={{ color: 'var(--text-dim)' }}>暂无基础模板，请在左侧新增。</p>
          )}
        </div>
      </div>
    </div>
  )
}