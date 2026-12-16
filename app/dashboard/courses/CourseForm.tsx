'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { toast } from '@/app/components/Toast'
import { saveUserCourse } from './actions'

export default function CourseForm({
  userId,
  groups,
  courseId,
  revisionId,
  initialCourse,
}: {
  userId: string
  groups: any[]
  courseId?: number
  revisionId?: number
  initialCourse?: any
}) {
  const router = useRouter()
  const supabase = createClient()
  const [saving, setSaving] = useState(false)
  const [uploadingArticleImg, setUploadingArticleImg] = useState<string | null>(null)

  const [title, setTitle] = useState(initialCourse?.title || '')
  const [icon, setIcon] = useState(initialCourse?.icon || '📚')
  const [meta, setMeta] = useState(initialCourse?.meta || '')
  const [description, setDescription] = useState(initialCourse?.description || '')
  const [detailedDescription, setDetailedDescription] = useState(initialCourse?.detailed_description || '')
  const [prereq, setPrereq] = useState(initialCourse?.prereq || '')
  const [groupId, setGroupId] = useState(initialCourse?.group_id ? String(initialCourse.group_id) : '')
  const [accessLevel, setAccessLevel] = useState(
    ['public', 'logged_in'].includes(initialCourse?.access_level) ? initialCourse.access_level : 'public'
  )
  const [syllabus, setSyllabus] = useState((initialCourse?.syllabus || []).join('\n'))
  const [chips, setChips] = useState((initialCourse?.chips || []).join(', '))
  const [chapters, setChapters] = useState<any[]>(
    (initialCourse?.chapters || []).map((ch: any) => ({
      ...ch,
      lessons: (ch.lessons || []).map((l: any) => ({
        ...l,
        uploadProgress: l.url ? 100 : 0,
        uploading: false,
        pendingFile: null as File | null,
      })),
    }))
  )

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px',
    borderRadius: '8px',
    border: '1px solid var(--border-subtle)',
    background: 'var(--bg-void)',
    color: 'white',
    marginBottom: '12px',
  }

  const addChapter = () => setChapters([...chapters, { chapterTitle: '新章节', lessons: [] }])

  const addLesson = (cIdx: number) => {
    const n = [...chapters]
    n[cIdx].lessons = n[cIdx].lessons || []
    n[cIdx].lessons.push({
      title: '新课时',
      type: 'video',
      url: '',
      content: '',
      uploadProgress: 0,
      uploading: false,
      pendingFile: null,
    })
    setChapters(n)
  }

  const deleteChapter = (cIdx: number) => setChapters(chapters.filter((_, i) => i !== cIdx))

  const deleteLesson = (cIdx: number, lIdx: number) => {
    const n = [...chapters]
    n[cIdx].lessons = n[cIdx].lessons.filter((_: any, i: number) => i !== lIdx)
    setChapters(n)
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, cIdx: number, lIdx: number, type: string) => {
    const file = e.target.files?.[0]
    if (!file) return
    const n = [...chapters]
    n[cIdx].lessons[lIdx].pendingFile = file
    n[cIdx].lessons[lIdx].type = type
    n[cIdx].lessons[lIdx].url = ''
    n[cIdx].lessons[lIdx].uploadProgress = 0
    n[cIdx].lessons[lIdx].uploading = false
    setChapters(n)
  }

  const handleConfirmUpload = async (cIdx: number, lIdx: number) => {
    const file: File | null = chapters[cIdx].lessons[lIdx].pendingFile
    if (!file) return

    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.access_token) {
      toast.error('登录状态已失效，请重新登录')
      return
    }

    const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '')
    const anonKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      ''

    if (!supabaseUrl) {
      toast.error('缺少 Supabase 地址配置')
      return
    }

    const ext = file.name.split('.').pop() || 'bin'
    const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
    const encodedPath = path.split('/').map(encodeURIComponent).join('/')
    const uploadUrl = `${supabaseUrl}/storage/v1/object/course-submissions/${encodedPath}`

    setChapters(prev => {
      const n = [...prev]
      n[cIdx].lessons[lIdx].uploading = true
      n[cIdx].lessons[lIdx].uploadProgress = 0
      return n
    })

    try {
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open('POST', uploadUrl, true)
        xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`)
        if (anonKey) xhr.setRequestHeader('apikey', anonKey)
        xhr.setRequestHeader('x-upsert', 'true')
        xhr.setRequestHeader('cache-control', '3600')
        xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
        xhr.timeout = 10 * 60 * 1000

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            const percent = Math.round((ev.loaded / ev.total) * 100)
            setChapters(prev => {
              const n = [...prev]
              n[cIdx].lessons[lIdx].uploadProgress = percent
              return n
            })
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

      setChapters(prev => {
        const n = [...prev]
        n[cIdx].lessons[lIdx].url = `private://${path}`
        n[cIdx].lessons[lIdx].uploadProgress = 100
        n[cIdx].lessons[lIdx].uploading = false
        n[cIdx].lessons[lIdx].pendingFile = null
        return n
      })
      toast.success('上传成功，审核通过后自动公开')
    } catch (err: any) {
      setChapters(prev => {
        const n = [...prev]
        n[cIdx].lessons[lIdx].uploading = false
        n[cIdx].lessons[lIdx].uploadProgress = 0
        return n
      })
      toast.error(err?.message || '上传失败')
    }
  }

  // 图文专栏内插入图片
  const handleArticleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, cIdx: number, lIdx: number) => {
    const file = e.target.files?.[0]
    if (!file) return
    const key = `${cIdx}-${lIdx}`
    setUploadingArticleImg(key)
    try {
      const ext = file.name.split('.').pop() || 'png'
      const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
      const { error } = await supabase.storage.from('course-submissions').upload(path, file)
      if (error) {
        toast.error('图片上传失败：' + error.message)
      } else {
        const n = [...chapters]
        const prev = n[cIdx].lessons[lIdx].content || ''
        n[cIdx].lessons[lIdx].content = `${prev}${prev ? '\n\n' : ''}![图片](private://${path})`
        setChapters(n)
        toast.success('图片已插入正文，审核通过后自动公开')
      }
    } finally {
      setUploadingArticleImg(null)
      e.target.value = ''
    }
  }

  const handleSubmit = async (submit: boolean) => {
    for (const ch of chapters) {
      for (const lesson of ch.lessons || []) {
        if (lesson.uploading) {
          toast.warning(`课时「${lesson.title}」正在上传中，请等待上传完成`)
          return
        }
        if (lesson.pendingFile && !lesson.url) {
          toast.warning(`课时「${lesson.title}」已选择文件，请先点击「确认上传」`)
          return
        }
      }
    }

    setSaving(true)
    const payload = {
      title,
      icon,
      meta,
      description,
      detailed_description: detailedDescription,
      prereq,
      group_id: groupId ? Number(groupId) : null,
      access_level: accessLevel,
      syllabus: syllabus.split('\n').map((s: string) => s.trim()).filter(Boolean),
      chips: chips.split(/[,，]/).map((s: string) => s.trim()).filter(Boolean),
      chapters: chapters.map(ch => ({
        chapterTitle: ch.chapterTitle,
        lessons: (ch.lessons || []).map((l: any) => ({
          title: l.title,
          type: l.type,
          url: l.url || '',
          content: l.content || '',
        })),
      })),
    }

    const res = await saveUserCourse(payload, submit, courseId, revisionId)
    setSaving(false)

    if (!res.success) {
      toast.error(res.error || '保存失败')
      return
    }

    toast.success(submit ? '已提交审核' : '草稿已保存')
    if (submit) {
      router.push('/dashboard/courses')
    } else if (!courseId && res.id) {
      router.push(`/dashboard/courses/${res.id}/edit`)
    } else {
      router.push('/dashboard/courses')
    }
    router.refresh()
  }

  return (
    <div className="ui-card" style={{ padding: 24 }}>
      <h2 style={{ fontSize: '1.4rem', marginBottom: 20, color: 'var(--cyan)' }}>
        {courseId ? '编辑课程' : '上传自制课程'}
      </h2>

      <div style={{ display: 'flex', gap: 12 }}>
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="课程名称" style={{ ...inputStyle, flex: 1 }} />
        <input value={icon} onChange={e => setIcon(e.target.value)} placeholder="图标" style={{ ...inputStyle, width: 80, textAlign: 'center' }} />
      </div>

      <select value={groupId} onChange={e => setGroupId(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}>
        <option value="">-- 选择所属大模块 --</option>
        {groups.map((g: any) => <option key={g.id} value={g.id}>{g.name}</option>)}
      </select>

      <input value={meta} onChange={e => setMeta(e.target.value)} placeholder="课时/标签，例如：12 课时 · 入门" style={inputStyle} />
      <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="简短介绍" rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
      <textarea value={detailedDescription} onChange={e => setDetailedDescription(e.target.value)} placeholder="详细介绍" rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
      <textarea value={syllabus} onChange={e => setSyllabus(e.target.value)} placeholder="核心大纲（每行一条）" rows={3} style={{ ...inputStyle, resize: 'vertical' }} />

      <div style={{ border: '1px solid var(--border-subtle)', padding: 16, borderRadius: 8, marginBottom: 16, background: 'rgba(0,0,0,0.2)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
          <h4 style={{ fontWeight: 'bold' }}>课程目录</h4>
          <button type="button" onClick={addChapter} style={{ background: 'var(--cyan)', color: '#05070d', border: 'none', padding: '4px 10px', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}>+ 添加大章</button>
        </div>

        {chapters.map((chap: any, cIdx: number) => (
          <div key={cIdx} style={{ marginBottom: 16, padding: 12, border: '1px dashed var(--border-subtle)', borderRadius: 6 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
              <input
                value={chap.chapterTitle}
                onChange={e => { const n = [...chapters]; n[cIdx].chapterTitle = e.target.value; setChapters(n) }}
                placeholder="大章标题"
                style={{ ...inputStyle, marginBottom: 0, flex: 1 }}
              />
              <button type="button" onClick={() => deleteChapter(cIdx)} style={{ padding: '0 12px', height: 40, background: 'transparent', border: '1px solid #ff4444', color: '#ff4444', borderRadius: 8, cursor: 'pointer', fontSize: 12 }}>删除章</button>
            </div>

            {(chap.lessons || []).map((lesson: any, lIdx: number) => (
              <div key={lIdx} style={{ marginLeft: 16, marginBottom: 8, padding: 8, background: 'rgba(255,255,255,0.05)', borderRadius: 4 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                  <input
                    value={lesson.title}
                    onChange={e => { const n = [...chapters]; n[cIdx].lessons[lIdx].title = e.target.value; setChapters(n) }}
                    placeholder="课时标题"
                    style={{ ...inputStyle, marginBottom: 0, flex: 1, fontSize: 12 }}
                  />
                  <select
                    value={lesson.type}
                    onChange={e => {
                      const n = [...chapters]
                      n[cIdx].lessons[lIdx].type = e.target.value
                      n[cIdx].lessons[lIdx].url = ''
                      n[cIdx].lessons[lIdx].content = ''
                      n[cIdx].lessons[lIdx].pendingFile = null
                      n[cIdx].lessons[lIdx].uploadProgress = 0
                      n[cIdx].lessons[lIdx].uploading = false
                      setChapters(n)
                    }}
                    style={{ ...inputStyle, width: 100, marginBottom: 0, fontSize: 12 }}
                  >
                    <option value="video">视频</option>
                    <option value="doc">文档 / PDF / 图片</option>
                    <option value="article">图文专栏</option>
                  </select>
                  <button type="button" onClick={() => deleteLesson(cIdx, lIdx)} style={{ padding: '0 10px', height: 36, background: 'transparent', border: '1px solid #ff4444', color: '#ff4444', borderRadius: 6, cursor: 'pointer', fontSize: 12 }}>删除节</button>
                </div>

                {lesson.type === 'article' ? (
                  <>
                    <textarea
                      value={lesson.content || ''}
                      onChange={e => { const n = [...chapters]; n[cIdx].lessons[lIdx].content = e.target.value; setChapters(n) }}
                      placeholder="在此输入图文内容（支持 Markdown 或 HTML，例如：![图片说明](图片链接)）"
                      rows={6}
                      style={{ ...inputStyle, marginBottom: 6, fontSize: 12, resize: 'vertical' }}
                    />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <label style={{ fontSize: 11, color: 'var(--cyan)', cursor: 'pointer', border: '1px solid var(--cyan)', padding: '3px 8px', borderRadius: 4 }}>
                        {uploadingArticleImg === `${cIdx}-${lIdx}` ? '图片上传中...' : '+ 上传图片插入正文'}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={e => handleArticleImageUpload(e, cIdx, lIdx)}
                          style={{ display: 'none' }}
                        />
                      </label>
                      <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>图片审核通过后会自动公开展示</span>
                    </div>
                  </>
                ) : (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', padding: '8px', border: '1px solid rgba(0,212,255,0.2)', borderRadius: 6, background: 'rgba(0,0,0,0.15)' }}>
                    <input
                      type="file"
                      accept={lesson.type === 'video' ? 'video/*' : '.pdf,.doc,.docx,image/*'}
                      onChange={e => handleFileSelect(e, cIdx, lIdx, lesson.type)}
                      style={{ fontSize: 11, flex: 1, minWidth: 160 }}
                      disabled={lesson.uploading}
                    />

                    {lesson.pendingFile && !lesson.uploading && !lesson.url && (
                      <>
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          {lesson.pendingFile.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleConfirmUpload(cIdx, lIdx)}
                          style={{
                            padding: '4px 12px',
                            background: 'var(--cyan)',
                            color: '#05070d',
                            border: 'none',
                            borderRadius: 6,
                            cursor: 'pointer',
                            fontSize: 11,
                            fontWeight: 'bold',
                          }}
                        >
                          确认上传
                        </button>
                      </>
                    )}

                    {lesson.uploading && (
                      <span style={{ fontSize: 12, color: 'var(--warn)', fontWeight: 'bold' }}>
                        上传中 {lesson.uploadProgress}%
                      </span>
                    )}

                    {lesson.url && !lesson.uploading && (
                      <span style={{ fontSize: 12, color: 'var(--green)', fontWeight: 'bold' }}>
                        已上传 ✓
                      </span>
                    )}

                    {!lesson.pendingFile && !lesson.url && !lesson.uploading && (
                      <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>未上传</span>
                    )}
                  </div>
                )}
              </div>
            ))}

            <button type="button" onClick={() => addLesson(cIdx)} style={{ marginLeft: 16, background: 'transparent', border: '1px solid var(--border-subtle)', color: 'white', padding: '4px 8px', borderRadius: 4, cursor: 'pointer', fontSize: 11 }}>+ 添加课时</button>
          </div>
        ))}
      </div>

      <select value={accessLevel} onChange={e => setAccessLevel(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}>
        <option value="public">Public - 公开课（所有人可见）</option>
        <option value="logged_in">Logged In - 普通用户课（需登录可见）</option>
      </select>

      <input value={prereq} onChange={e => setPrereq(e.target.value)} placeholder="先修要求" style={inputStyle} />
      <input value={chips} onChange={e => setChips(e.target.value)} placeholder="标签（逗号隔开）" style={inputStyle} />

      <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
        <button type="button" onClick={() => handleSubmit(false)} disabled={saving} style={{ flex: 1, padding: 12, background: 'transparent', border: '1px solid var(--cyan)', color: 'var(--cyan)', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>
          保存草稿
        </button>
        <button type="button" onClick={() => handleSubmit(true)} disabled={saving} style={{ flex: 1, padding: 12, background: 'var(--cyan)', color: '#05070d', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer', border: 'none' }}>
          {saving ? '处理中...' : '提交审核'}
        </button>
      </div>
    </div>
  )
}