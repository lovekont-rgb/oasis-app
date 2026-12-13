'use client'

import { toast } from '@/app/components/Toast'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createTool, updateTool, deleteToolAction } from './actions'

export default function ToolsClient({ initialTools }: { initialTools: any[] }) {
  const formRef = useRef<HTMLFormElement>(null)
  const router = useRouter()
  
  const [activeCat, setActiveCat] = useState('all')
  // 新增：用于控制当前处于“编辑”状态的工具
  const [editingTool, setEditingTool] = useState<any>(null)

  const categories = [
    { key: 'all', label: '全部' },
    { key: 'text', label: '对话 / 文本' },
    { key: 'image', label: '图像' },
    { key: 'video', label: '视频' },
    { key: 'code', label: '编程 / Agent' },
    { key: 'audio', label: '音频 / 音乐' },
    { key: 'office', label: '办公 / 效率' }
  ]

  const filteredTools = initialTools.filter(tool => 
    activeCat === 'all' ? true : tool.category === activeCat
  )

  const handleSubmit = async (formData: FormData) => {
    try {
      let result
      if (editingTool) {
        result = await updateTool(editingTool.id, formData)
      } else {
        result = await createTool(formData)
      }

      if (result.success) {
        toast.success(editingTool ? '更新成功！' : '发布成功！')
        setEditingTool(null)
        formRef.current?.reset()
        router.refresh()
      } else {
        toast.error('操作失败: ' + result.error)
      }
    } catch (err: any) {
      toast.error('请求异常: ' + err.message)
    }
  }

  const handleEdit = (tool: any) => {
    setEditingTool(tool)
    // 平滑滚动回顶部表单
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '32px' }}>
      
      {/* 左侧：表单 */}
      <div className="ui-card" style={{ height: 'fit-content' }}>
        <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', color: 'var(--cyan)' }}>
          {editingTool ? '编辑工具信息' : '上架新工具'}
        </h3>
        {/* 加上 key：切换编辑对象时强制重置表单状态 */}
        <form key={editingTool?.id || 'new'} ref={formRef} action={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ fontSize: '13px', display: 'block', marginBottom: '6px', color: 'var(--text-secondary)' }}>工具名称 *</label>
            <input name="name" required defaultValue={editingTool?.name} placeholder="例如：ChatGPT" style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }} />
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ fontSize: '13px', display: 'block', marginBottom: '6px', color: 'var(--text-secondary)' }}>所属分类 *</label>
              <select name="category" required defaultValue={editingTool?.category || 'text'} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }}>
                <option value="text">对话 / 文本</option>
                <option value="image">图像</option>
                <option value="video">视频</option>
                <option value="code">编程 / Agent</option>
                <option value="audio">音频 / 音乐</option>
                <option value="office">办公 / 效率</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '13px', display: 'block', marginBottom: '6px', color: 'var(--text-secondary)' }}>定价模式 *</label>
              <select name="pricing" required defaultValue={editingTool?.pricing || 'free'} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }}>
                <option value="free">Free (免费)</option>
                <option value="paid">Paid (付费)</option>
                <option value="oss">Open (开源)</option>
              </select>
            </div>
          </div>

          <div>
            <label style={{ fontSize: '13px', display: 'block', marginBottom: '6px', color: 'var(--text-secondary)' }}>一句话描述</label>
            <textarea name="description" rows={2} defaultValue={editingTool?.description} placeholder="简单介绍这个工具的作用..." style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white', resize: 'vertical' }}></textarea>
          </div>

          {/* 新增字段：官网链接 */}
          <div>
            <label style={{ fontSize: '13px', display: 'block', marginBottom: '6px', color: 'var(--text-secondary)' }}>官网链接</label>
            <input name="website_url" defaultValue={editingTool?.website_url} placeholder="https://..." style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }} />
          </div>

          {/* 新增字段：详细介绍 */}
          <div>
            <label style={{ fontSize: '13px', display: 'block', marginBottom: '6px', color: 'var(--text-secondary)' }}>详细介绍</label>
            <textarea name="full_description" rows={5} defaultValue={editingTool?.full_description} placeholder="工具的长文本介绍..." style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white', resize: 'vertical' }}></textarea>
          </div>

          {/* 新增字段：核心功能 */}
          <div>
            <label style={{ fontSize: '13px', display: 'block', marginBottom: '6px', color: 'var(--text-secondary)' }}>核心功能（多个用逗号分隔）</label>
            <input name="features" defaultValue={editingTool?.features?.join(', ')} placeholder="例如：智能对话, 代码编写" style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }} />
          </div>
          <div>
            <label style={{ fontSize: '13px', display: 'block', marginBottom: '6px', color: 'var(--text-secondary)' }}>标签（多个用逗号分隔）</label>
            <input name="tags" defaultValue={editingTool?.tags?.join(', ')} placeholder="例如：AI画图, 赛博朋克, 人像" style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }} />
          </div>
          
          <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
            {editingTool && (
              <button type="button" onClick={() => setEditingTool(null)} style={{ flex: 1, padding: '12px', background: 'transparent', border: '1px solid var(--border-subtle)', color: 'white', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                取消
              </button>
            )}
            <button type="submit" style={{ flex: 2, padding: '12px', background: 'var(--cyan)', color: '#05070d', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', border: 'none' }}>
              {editingTool ? '保存修改' : '确认上架'}
            </button>
          </div>
        </form>
      </div>

      {/* 右侧：数据列表 */}
      <div className="ui-card">
        <h3 style={{ fontSize: '1.2rem', marginBottom: '16px' }}>
          已上架工具 {activeCat !== 'all' && `- ${categories.find(c => c.key === activeCat)?.label}`} ({filteredTools.length})
        </h3>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '20px' }}>
          {categories.map(cat => (
            <button
              key={cat.key}
              onClick={() => setActiveCat(cat.key)}
              style={{
                padding: '6px 14px', borderRadius: '100px', fontSize: '13px', cursor: 'pointer',
                transition: '0.3s', border: '1px solid',
                borderColor: activeCat === cat.key ? 'var(--cyan)' : 'var(--border-subtle)',
                background: activeCat === cat.key ? 'var(--cyan)' : 'transparent',
                color: activeCat === cat.key ? '#05070d' : 'var(--text-secondary)',
                fontWeight: activeCat === cat.key ? 'bold' : 'normal'
              }}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '800px', overflowY: 'auto', paddingRight: '8px' }}>
          {filteredTools.map((tool) => (
            <div key={tool.id} style={{ padding: '16px', background: 'var(--bg-void)', border: '1px solid var(--border-subtle)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h4 style={{ fontWeight: 'bold', fontSize: '15px', marginBottom: '4px' }}>{tool.name}</h4>
                <span style={{ fontSize: '12px', color: 'var(--text-dim)' }}>{tool.category} · {tool.pricing}</span>
              </div>
              
              <div style={{ display: 'flex', gap: '8px' }}>
                {/* 新增编辑按钮 */}
                <button onClick={() => handleEdit(tool)} style={{ background: 'transparent', border: '1px solid var(--cyan)', color: 'var(--cyan)', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', transition: '0.2s' }}>
                  编辑
                </button>
                <form action={deleteToolAction}>
                  <input type="hidden" name="id" value={tool.id} />
                  <button type="submit" style={{ background: 'transparent', border: '1px solid #ff4444', color: '#ff4444', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', transition: '0.2s' }}>
                    下架
                  </button>
                </form>
              </div>
            </div>
          ))}
          {filteredTools.length === 0 && <p style={{ color: 'var(--text-dim)' }}>该分类下暂无工具。</p>}
        </div>
      </div>

    </div>
  )
}