'use client'
import { toast } from '@/app/components/Toast'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createGroup, updateGroup, deleteGroupAction } from './actions'

export default function CourseGroupsClient({ initialGroups }: { initialGroups: any[] }) {
  const formRef = useRef<HTMLFormElement>(null)
  const router = useRouter()
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formData, setFormData] = useState<any>({})

  const inputStyle = { width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white', marginBottom: '12px' }

  const handleEditClick = (group: any) => {
    setEditingId(group.id)
    setFormData(group)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setFormData({})
    formRef.current?.reset()
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const res = editingId ? await updateGroup(editingId, data) : await createGroup(data)
    if (res.success) {
      toast.success(editingId ? '修改成功' : '新增成功')
      handleCancelEdit()
      router.refresh()
    } else {
      toast.error(res.error || '操作失败')
    }
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
      <div className="ui-card" style={{ height: 'fit-content' }}>
        <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', color: 'var(--cyan)' }}>{editingId ? '编辑模块' : '新增大模块'}</h3>
        <form ref={formRef} onSubmit={handleSubmit} key={editingId || 'new'}>
          <input name="name" defaultValue={formData.name} placeholder="模块名称 (如: 提示词工程)" required style={inputStyle} />
          <input name="icon" defaultValue={formData.icon} placeholder="图标 (如: ⌘)" required style={inputStyle} />
          <input name="sort_order" type="number" defaultValue={formData.sort_order || 0} placeholder="排序值 (越小越靠前)" required style={inputStyle} />
          <textarea name="description" defaultValue={formData.description} placeholder="模块简介" rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
          
          <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
            <button type="submit" style={{ flex: 1, padding: '12px', background: 'var(--cyan)', color: '#05070d', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', border: 'none' }}>{editingId ? '保存修改' : '确认发布'}</button>
            {editingId && <button type="button" onClick={handleCancelEdit} style={{ padding: '12px', background: 'transparent', border: '1px solid var(--border-subtle)', color: 'white', borderRadius: '8px', cursor: 'pointer' }}>取消</button>}
          </div>
        </form>
      </div>

      <div className="ui-card">
        <h3 style={{ fontSize: '1.2rem', marginBottom: '20px' }}>已发布模块 ({initialGroups.length})</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '600px', overflowY: 'auto' }}>
          {initialGroups.map((g) => (
            <div key={g.id} style={{ padding: '16px', background: 'var(--bg-void)', border: '1px solid var(--border-subtle)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div><h4 style={{ fontWeight: 'bold' }}>{g.icon} {g.name}</h4></div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button onClick={() => handleEditClick(g)} style={{ background: 'transparent', border: '1px solid var(--cyan)', color: 'var(--cyan)', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px' }}>编辑</button>
                <form action={deleteGroupAction}><input type="hidden" name="id" value={g.id} /><button type="submit" style={{ border: '1px solid #ff4444', color: '#ff4444', padding: '6px 12px', borderRadius: '6px', background: 'transparent', cursor: 'pointer' }}>删除</button></form>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}