'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { deleteMyPortfolio, createMyPortfolio, updateMyPortfolio } from './actions'
import { toast } from '@/app/components/Toast'

function formatRelativeDate(dateStr?: string | null) {
  if (!dateStr) return '未知时间'
  const target = new Date(dateStr)
  if (isNaN(target.getTime())) return '未知时间'

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime()

  const diffMs = now.getTime() - target.getTime()
  if (diffMs < 0) return '今天'

  const dayDiff = Math.floor((startOfToday - startOfTarget) / (24 * 60 * 60 * 1000))

  if (dayDiff <= 0) return '今天'
  if (dayDiff === 1) return '昨天'
  if (dayDiff < 30) return `${dayDiff}天前`
  if (dayDiff < 365) {
    const monthDiff = Math.floor(dayDiff / 30)
    return `${Math.max(1, monthDiff)}个月前`
  }
  const yearDiff = Math.floor(dayDiff / 365)
  return `${Math.max(1, yearDiff)}年前`
}

export default function PortfolioClient({
  initialData,
  userEmail,
  initialProjects = [],
  initialProjectId = '',
}: {
  initialData: any[]
  userEmail: string
  initialProjects?: any[]
  initialProjectId?: string
}) {
  const router = useRouter()
  const supabase = createClient()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('作品集')
  const [content, setContent] = useState('')
  const [fileUrl, setFileUrl] = useState('')
  const [fileType, setFileType] = useState('')
  const [projectId, setProjectId] = useState('')
  const [isPublic, setIsPublic] = useState(true)

  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)

  const projectMap: Record<string, string> = {}
  for (const p of initialProjects || []) {
    projectMap[String(p.id)] = p.title
  }

  const resetUploadState = () => {
    setPendingFile(null)
    setUploading(false)
    setUploadProgress(0)
  }

  const openNewModal = () => {
    setEditingId(null)
    setTitle('')
    setCategory('作品集')
    setContent('')
    setFileUrl('')
    setFileType('')
    setProjectId(initialProjectId || '')
    setIsPublic(true)
    resetUploadState()
    setIsModalOpen(true)
  }

  const openEditModal = (item: any) => {
    setEditingId(item.id)
    setTitle(item.title)
    setCategory(item.category)
    setContent(item.content || '')
    setFileUrl(item.file_url || '')
    setFileType(item.file_type || '')
    setProjectId(item.project_id ? String(item.project_id) : '')
    setIsPublic(item.is_public !== false)
    resetUploadState()
    setIsModalOpen(true)
  }

  const handleDelete = async (id: number) => {
    if (!window.confirm('确定要下架并删除这个作品吗？')) return
    const res = await deleteMyPortfolio(id)
    if (res.success) {
      toast.success('作品已删除')
      router.refresh()
    } else {
      toast.error(res.error || '删除失败')
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const lowerName = file.name.toLowerCase()
    const allowed =
      lowerName.endsWith('.pdf') ||
      lowerName.endsWith('.md') ||
      lowerName.endsWith('.mp4') ||
      file.type === 'video/mp4'

    if (!allowed) {
      toast.error('仅支持 PDF、Markdown（.md）、MP4 视频')
      e.target.value = ''
      return
    }

    if (file.size > 50 * 1024 * 1024) {
      toast.error('文件不能超过 50MB')
      return
    }

    setPendingFile(file)
    setFileUrl('')
    setUploadProgress(0)
  }

  const handleConfirmUpload = async () => {
    const file = pendingFile
    if (!file) return

    setUploading(true)
    setUploadProgress(0)

    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token) {
        toast.error('登录状态已失效，请重新登录')
        setUploading(false)
        return
      }

      const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '')
      const anonKey =
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        ''

      if (!supabaseUrl) {
        toast.error('缺少 Supabase 地址配置')
        setUploading(false)
        return
      }

      const lowerName = file.name.toLowerCase()
      const isMd = lowerName.endsWith('.md')
      const isPdf = lowerName.endsWith('.pdf')

      const ext = file.name.split('.').pop() || 'bin'
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`
      const encodedName = encodeURIComponent(fileName)
      const uploadUrl = `${supabaseUrl}/storage/v1/object/portfolio-files/${encodedName}`

      const contentType = isMd
        ? 'text/plain'
        : isPdf
          ? 'application/pdf'
          : (file.type || 'video/mp4')

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open('POST', uploadUrl, true)
        xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`)
        if (anonKey) xhr.setRequestHeader('apikey', anonKey)
        xhr.setRequestHeader('x-upsert', 'true')
        xhr.setRequestHeader('cache-control', '3600')
        xhr.setRequestHeader('Content-Type', contentType)
        xhr.timeout = 10 * 60 * 1000

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            const percent = Math.round((ev.loaded / ev.total) * 100)
            setUploadProgress(percent)
          }
        }

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve()
          } else {
            let msg = `上传失败 (${xhr.status})`
            try {
              const json = JSON.parse(xhr.responseText)
              if (json?.message) msg = json.message
            } catch {}
            reject(new Error(msg))
          }
        }

        xhr.onerror = () => reject(new Error('网络异常，上传失败'))
        xhr.ontimeout = () => reject(new Error('上传超时，请检查网络后重试'))
        xhr.send(file)
      })

      const { data } = supabase.storage.from('portfolio-files').getPublicUrl(fileName)
      setFileUrl(data.publicUrl)
      setFileType(isPdf ? 'pdf' : isMd ? 'md' : 'video')
      setPendingFile(null)
      setUploadProgress(100)
      toast.success('文件上传成功')
    } catch (err: any) {
      toast.error(err?.message || '文件上传失败')
      setUploadProgress(0)
    }

    setUploading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fileUrl) return toast.warning('请先上传文件')
    if (uploading) return toast.warning('文件正在上传中，请稍候')
    setLoading(true)

    const payload = {
      title,
      category,
      content,
      file_url: fileUrl,
      file_type: fileType,
      project_id: projectId ? Number(projectId) : null,
      is_public: isPublic,
      cover_url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=800&auto=format&fit=crop',
    }

    const res = editingId
      ? await updateMyPortfolio(editingId, payload)
      : await createMyPortfolio({ ...payload, author_name: userEmail.split('@')[0] })

    setLoading(false)

    if (res.success) {
      setIsModalOpen(false)
      toast.success(editingId ? '作品更新成功' : '作品提交成功')
      router.refresh()
    } else {
      toast.error(res.error || '操作失败，请重试')
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '32px', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 className="ui-title" style={{ fontSize: '2rem', marginBottom: '8px' }}>我的作品</h1>
          <p style={{ color: 'var(--text-secondary)' }}>管理你发布的实战项目与创意作品。</p>
        </div>
        <button onClick={openNewModal} style={{ padding: '12px 28px', background: 'var(--cyan)', color: '#05070d', borderRadius: '100px', fontWeight: 'bold', border: 'none', cursor: 'pointer' }}>+ 上传新作品</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '24px' }}>
        {initialData.map(item => (
          <div key={item.id} className="ui-card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ position: 'relative' }}>
              <Link href={`/portfolio/${item.id}`} style={{ textDecoration: 'none', display: 'flex', flexDirection: 'column', flex: 1 }}>
                <div style={{ position: 'relative', width: '100%', aspectRatio: '16/9', overflow: 'hidden' }}>
                  <Image src={item.cover_url || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe'} alt={item.title || '作品封面'} fill style={{ objectFit: 'cover' }} />
                </div>
                <div style={{ padding: '16px 20px', flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '8px' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-primary)', margin: 0 }}>{item.title}</h3>
                    <span style={{ fontSize: '10px', padding: '2px 6px', borderRadius: '4px', border: '1px solid', flexShrink: 0, color: item.status === 'approved' ? 'var(--green)' : item.status === 'rejected' ? '#ff4444' : 'var(--warn)', borderColor: item.status === 'approved' ? 'var(--green)' : item.status === 'rejected' ? '#ff4444' : 'var(--warn)' }}>
                      {item.status === 'approved' ? '已发布' : item.status === 'rejected' ? '已驳回' : '审核中'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 12 }}>
                    <span style={{ color: 'var(--cyan)' }}>{item.category}</span>
                    {item.project_id && (
                      <span style={{ color: 'var(--text-secondary)' }}>
                        🎯 {projectMap[String(item.project_id)] || `项目实战 #${item.project_id}`}
                      </span>
                    )}
                    {item.is_public === false && (
                      <span style={{ color: 'var(--warn)' }}>🔒 仅实战记录不公开</span>
                    )}
                    <span
                      style={{ color: 'var(--text-dim)' }}
                      title={item.created_at ? new Date(item.created_at).toLocaleString('zh-CN') : ''}
                    >
                      🕒 发布于 {formatRelativeDate(item.created_at)}
                    </span>
                  </div>
                  {item.status === 'rejected' && item.reject_reason && (
                    <p style={{ fontSize: '11px', color: '#ff4444', marginTop: '8px', padding: '8px', background: 'rgba(255,68,68,0.05)', borderRadius: '4px' }}>驳回理由：{item.reject_reason}</p>
                  )}
                </div>
              </Link>
            </div>
            <div style={{ padding: '0 20px 16px', display: 'flex', gap: '8px' }}>
              <button onClick={() => openEditModal(item)} style={{ flex: 1, padding: '8px', background: 'rgba(0,212,255,0.1)', color: 'var(--cyan)', border: '1px solid rgba(0,212,255,0.3)', borderRadius: '8px', fontSize: '13px', cursor: 'pointer' }}>编辑</button>
              <button onClick={() => handleDelete(item.id)} style={{ flex: 1, padding: '8px', background: 'rgba(255,68,68,0.1)', color: '#ff4444', border: '1px solid rgba(255,68,68,0.3)', borderRadius: '8px', fontSize: '13px', cursor: 'pointer' }}>删除</button>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && typeof document !== 'undefined' && createPortal(
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(0,0,0,0.82)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px 16px',
            boxSizing: 'border-box',
          }}
        >
          <div
            className="ui-card"
            style={{
              width: '100%',
              maxWidth: '600px',
              maxHeight: 'calc(100vh - 48px)',
              display: 'flex',
              flexDirection: 'column',
              position: 'relative',
              overflow: 'hidden',
              padding: 0,
            }}
          >
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              aria-label="关闭"
              style={{
                position: 'absolute',
                top: '16px',
                right: '20px',
                zIndex: 2,
                background: 'transparent',
                border: 'none',
                color: 'var(--text-dim)',
                fontSize: '24px',
                lineHeight: 1,
                cursor: 'pointer',
              }}
            >
              ×
            </button>

            <div style={{ overflowY: 'auto', padding: '36px 40px 40px' }}>
              <h2 className="ui-title" style={{ fontSize: '1.6rem', marginBottom: '16px', paddingRight: 24 }}>
                {editingId ? '编辑作品' : '上传新作品'}
              </h2>
              {editingId && (
                <p style={{ color: 'var(--warn)', fontSize: '12px', marginBottom: '16px' }}>
                  * 修改后需重新经过管理员审核方可展示
                </p>
              )}

              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  required
                  placeholder="作品标题"
                  style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white', boxSizing: 'border-box' }}
                />

                <select
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white', boxSizing: 'border-box' }}
                >
                  <option value="作品集">作品集</option>
                  <option value="优秀作品">优秀作品</option>
                  <option value="兼职接单">兼职接单</option>
                </select>

                <div>
                  <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                    关联项目实战（选填）
                  </label>
                  <select
                    value={projectId}
                    onChange={e => setProjectId(e.target.value)}
                    style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white', boxSizing: 'border-box' }}
                  >
                    <option value="">-- 不关联项目实战（普通作品） --</option>
                    {initialProjects.map((p: any) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>
                  <p style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: 4 }}>
                    关联项目实战后，管理员审核通过会算作“参加项目实战 1 次”（同一项目只计 1 次）。
                  </p>
                </div>

                <textarea
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  required
                  rows={3}
                  placeholder="创作说明..."
                  style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white', resize: 'vertical', boxSizing: 'border-box' }}
                />

                <div style={{ border: '1px dashed var(--cyan)', padding: '20px', borderRadius: '8px', background: 'rgba(0,212,255,0.05)' }}>
                  <label style={{ display: 'block', marginBottom: '6px', color: 'var(--cyan)', fontWeight: 'bold', fontSize: '14px' }}>
                    上传源文件
                  </label>
                  <p style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 0, marginBottom: 8 }}>
                    支持 PDF、Markdown（.md）、MP4 视频，单文件不超过 50MB。
                  </p>
                  <input
                    type="file"
                    accept=".pdf,.md,video/mp4"
                    onChange={handleFileSelect}
                    disabled={uploading}
                    style={{ fontSize: '14px', color: 'var(--text-secondary)', maxWidth: '100%' }}
                  />

                  <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    {pendingFile && !uploading && !fileUrl && (
                      <>
                        <span style={{ fontSize: 12, color: 'var(--text-secondary)', wordBreak: 'break-all' }}>
                          {pendingFile.name}
                        </span>
                        <button
                          type="button"
                          onClick={handleConfirmUpload}
                          style={{ padding: '6px 14px', borderRadius: 6, border: 'none', background: 'var(--cyan)', color: '#05070d', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                        >
                          确认上传
                        </button>
                      </>
                    )}

                    {uploading && (
                      <div style={{ flex: 1, minWidth: 180 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--warn)', marginBottom: 4 }}>
                          <span>上传中...</span>
                          <span>{uploadProgress}%</span>
                        </div>
                        <div style={{ width: '100%', height: 6, background: 'var(--border-subtle)', borderRadius: 100, overflow: 'hidden' }}>
                          <div style={{ width: `${uploadProgress}%`, height: '100%', background: 'var(--cyan)', transition: 'width 0.2s' }} />
                        </div>
                      </div>
                    )}

                    {fileUrl && !uploading && (
                      <span style={{ fontSize: 12, color: 'var(--green)' }}>✓ 文件已就绪</span>
                    )}
                  </div>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '13px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={!isPublic} onChange={e => setIsPublic(!e.target.checked)} />
                  仅作为实战记录不公开（不在作品广场展示）
                </label>

                <button
                  type="submit"
                  disabled={loading || uploading}
                  style={{
                    padding: '14px',
                    background: 'var(--cyan)',
                    color: '#05070d',
                    borderRadius: '8px',
                    fontWeight: 'bold',
                    fontSize: '16px',
                    border: 'none',
                    cursor: loading || uploading ? 'not-allowed' : 'pointer',
                    marginTop: '8px',
                    opacity: loading || uploading ? 0.6 : 1,
                  }}
                >
                  {loading ? '提交中...' : '确认提交'}
                </button>
              </form>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}