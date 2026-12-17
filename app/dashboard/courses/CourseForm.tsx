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
  }

  const hintStyle: React.CSSProperties = {
    fontSize: '11px',
    color: 'var(--text-dim)',
    marginTop: '4px',
    marginBottom: '12px',
    lineHeight: 1.4,
  }

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '13px',
    fontWeight: 600,
    color: 'var(--text-primary)',
    marginBottom: '6px',
  }

  const reqMark = <span style={{ color: '#ff4444', marginLeft: 4 }}>*</span>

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

  const validateForm = (): string | null => {
    if (!title.trim()) return '请填写课程名称'
    if (!groupId) return '请选择所属大模块'
    if (!description.trim()) return '请填写简短介绍'

    if (!Array.isArray(chapters) || chapters.length === 0) {
      return '课程目录至少需要添加 1 个大章'
    }

    for (let cIdx = 0; cIdx < chapters.length; cIdx++) {
      const chap = chapters[cIdx]
      if (!chap.chapterTitle?.trim()) {
        return `第 ${cIdx + 1} 章缺少大章标题`
      }
      if (!chap.lessons || chap.lessons.length === 0) {
        return `第 ${cIdx + 1} 章至少需要添加 1 个课时`
      }
      for (let lIdx = 0; lIdx < chap.lessons.length; lIdx++) {
        const lesson = chap.lessons[lIdx]
        const label = `第 ${cIdx + 1} 章第 ${lIdx + 1} 节`
        if (!lesson.title?.trim()) {
          return `${label}缺少课时标题`
        }
        if (lesson.uploading) {
          return `${label}「${lesson.title}」正在上传中，请等待完成`
        }
        if (lesson.pendingFile && !lesson.url) {
          return `${label}「${lesson.title}」已选择文件，请先点击「确认上传」`
        }
        if (lesson.type === 'video' || lesson.type === 'doc') {
          if (!lesson.url) {
            return `${label}「${lesson.title}」还未上传课程内容文件`
          }
        } else if (lesson.type === 'article') {
          if (!lesson.content || !lesson.content.trim()) {
            return `${label}「${lesson.title}」缺少图文正文内容`
          }
        }
      }
    }
    return null
  }

  const handleSubmit = async (submit: boolean) => {
    const errMsg = validateForm()
    if (errMsg) {
      toast.warning(errMsg)
      return
    }

    setSaving(true)
    const payload = {
      title: title.trim(),
      icon: icon.trim() || '📚',
      meta: meta.trim(),
      description: description.trim(),
      detailed_description: detailedDescription.trim() || description.trim(),
      prereq: prereq.trim() || '无',
      group_id: groupId ? Number(groupId) : null,
      access_level: accessLevel,
      syllabus: syllabus.split('\n').map((s: string) => s.trim()).filter(Boolean),
      chips: chips.split(/[,，]/).map((s: string) => s.trim()).filter(Boolean),
      chapters: chapters.map(ch => ({
        chapterTitle: ch.chapterTitle.trim(),
        lessons: (ch.lessons || []).map((l: any) => ({
          title: l.title.trim(),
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
      <h2 style={{ fontSize: '1.4rem', marginBottom: 8, color: 'var(--cyan)' }}>
        {courseId ? '编辑课程' : '上传自制课程'}
      </h2>
      <p style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 20 }}>
        带 <span style={{ color: '#ff4444' }}>*</span> 为必填项；其余选填项不填会自动使用默认值。
      </p>

      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>课程名称{reqMark}</label>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="课程名称" style={inputStyle} />
          <div style={hintStyle}>示例：AI 视频从零到接单。建议 10–20 字，清楚说明学什么。</div>
        </div>
        <div style={{ width: 90 }}>
          <label style={labelStyle}>图标</label>
          <input value={icon} onChange={e => setIcon(e.target.value)} placeholder="📚" style={{ ...inputStyle, textAlign: 'center' }} />
          <div style={{ ...hintStyle, textAlign: 'center' }}>选填，默认 📚</div>
        </div>
      </div>

      <label style={labelStyle}>所属大模块{reqMark}</label>
      <select value={groupId} onChange={e => setGroupId(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}>
        <option value="">-- 选择所属大模块 --</option>
        {groups.map((g: any) => <option key={g.id} value={g.id}>{g.name}</option>)}
      </select>
      <div style={hintStyle}>选择最接近的能力分类，决定课程在哪个大模块下展示。</div>

      <label style={labelStyle}>课时/标签</label>
      <input value={meta} onChange={e => setMeta(e.target.value)} placeholder="例如：12 课时 · 入门" style={inputStyle} />
      <div style={hintStyle}>选填。例如：12 课时 · 核心必修；不填也可以正常发布。</div>

      <label style={labelStyle}>简短介绍{reqMark}</label>
      <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="用 1–2 句话说明学完能做什么" rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
      <div style={hintStyle}>会显示在课程列表和详情页顶部，建议写清楚：讲什么、适合谁、学完能做什么。</div>

      <label style={labelStyle}>详细介绍</label>
      <textarea value={detailedDescription} onChange={e => setDetailedDescription(e.target.value)} placeholder="补充课程亮点、适合人群、学习收获" rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
      <div style={hintStyle}>选填。不填时，详情页会自动使用上面的简短介绍。</div>

      <label style={labelStyle}>核心大纲</label>
      <textarea value={syllabus} onChange={e => setSyllabus(e.target.value)} placeholder="每行一条，例如：&#10;提示词基础结构&#10;图生视频工作流" rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
      <div style={hintStyle}>选填。每行写一条大纲；不填则详情页不显示大纲卡片。</div>

      <div style={{ border: '1px solid var(--border-subtle)', padding: 16, borderRadius: 8, marginBottom: 12, background: 'rgba(0,0,0,0.2)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div>
            <h4 style={{ fontWeight: 'bold', fontSize: 14 }}>课程目录{reqMark}</h4>
            <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 2 }}>
              至少 1 个大章 + 1 个课时；每节课的标题和内容都要完整。
            </div>
          </div>
          <button type="button" onClick={addChapter} style={{ background: 'var(--cyan)', color: '#05070d', border: 'none', padding: '6px 12px', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 700 }}>+ 添加大章</button>
        </div>

        {chapters.length === 0 && (
          <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-dim)', fontSize: 12 }}>
            还没有章节，点击右上角「+ 添加大章」开始创建目录。
          </div>
        )}

        {chapters.map((chap: any, cIdx: number) => (
          <div key={cIdx} style={{ marginTop: 12, marginBottom: 16, padding: 12, border: '1px dashed var(--border-subtle)', borderRadius: 6 }}>
            <label style={{ ...labelStyle, fontSize: 12 }}>第 {cIdx + 1} 章标题{reqMark}</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
              <input
                value={chap.chapterTitle}
                onChange={e => { const n = [...chapters]; n[cIdx].chapterTitle = e.target.value; setChapters(n) }}
                placeholder="例如：第一章 · 基础入门"
                style={{ ...inputStyle, marginBottom: 0, flex: 1 }}
              />
              <button type="button" onClick={() => deleteChapter(cIdx)} style={{ padding: '0 12px', height: 40, background: 'transparent', border: '1px solid #ff4444', color: '#ff4444', borderRadius: 8, cursor: 'pointer', fontSize: 12 }}>删除章</button>
            </div>
            <div style={hintStyle}>建议按阶段命名，例如：第一章 · 基础入门。</div>

            {(chap.lessons || []).map((lesson: any, lIdx: number) => (
              <div key={lIdx} style={{ marginLeft: 12, marginBottom: 12, padding: 10, background: 'rgba(255,255,255,0.04)', borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                  <input
                    value={lesson.title}
                    onChange={e => { const n = [...chapters]; n[cIdx].lessons[lIdx].title = e.target.value; setChapters(n) }}
                    placeholder="课时标题（必填）"
                    style={{ ...inputStyle, flex: 1, fontSize: 12 }}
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
                    style={{ ...inputStyle, width: 130, fontSize: 12 }}
                  >
                    <option value="video">视频</option>
                    <option value="doc">文档 / PDF / 图片</option>
                    <option value="article">图文专栏</option>
                  </select>
                  <button type="button" onClick={() => deleteLesson(cIdx, lIdx)} style={{ padding: '0 10px', height: 36, background: 'transparent', border: '1px solid #ff4444', color: '#ff4444', borderRadius: 6, cursor: 'pointer', fontSize: 12 }}>删除节</button>
                </div>
                <div style={hintStyle}>课时标题必填，例如：1.1 认识工具与工作流。</div>

                {lesson.type === 'article' ? (
                  <>
                    <label style={{ ...labelStyle, fontSize: 12 }}>图文正文{reqMark}</label>
                    <textarea
                      value={lesson.content || ''}
                      onChange={e => { const n = [...chapters]; n[cIdx].lessons[lIdx].content = e.target.value; setChapters(n) }}
                      placeholder="直接输入正文，支持 Markdown 或 HTML；也可以点击下方按钮插入图片"
                      rows={6}
                      style={{ ...inputStyle, marginBottom: 6, fontSize: 12, resize: 'vertical' }}
                    />
                    <div style={hintStyle}>必填。正文会直接显示在学习页中间区域，不再跳转外链。</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <label style={{ fontSize: 11, color: 'var(--cyan)', cursor: 'pointer', border: '1px solid var(--cyan)', padding: '4px 10px', borderRadius: 4 }}>
                        {uploadingArticleImg === `${cIdx}-${lIdx}` ? '图片上传中...' : '+ 上传图片插入正文'}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={e => handleArticleImageUpload(e, cIdx, lIdx)}
                          style={{ display: 'none' }}
                        />
                      </label>
                      <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>图片会在审核通过后自动公开展示</span>
                    </div>
                  </>
                ) : (
                  <>
                    <label style={{ ...labelStyle, fontSize: 12 }}>
                      {lesson.type === 'video' ? '视频文件' : '文档 / PDF / 图片文件'}{reqMark}
                    </label>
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
                    <div style={hintStyle}>选择文件后，必须点击「确认上传」，看到「已上传 ✓」才算完成。</div>
                  </>
                )}
              </div>
            ))}

            <button type="button" onClick={() => addLesson(cIdx)} style={{ marginLeft: 12, background: 'transparent', border: '1px solid var(--border-subtle)', color: 'white', padding: '5px 10px', borderRadius: 4, cursor: 'pointer', fontSize: 11 }}>+ 添加课时</button>
          </div>
        ))}
      </div>

      <label style={labelStyle}>访问级别</label>
      <select value={accessLevel} onChange={e => setAccessLevel(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}>
        <option value="public">Public - 公开课（所有人可见）</option>
        <option value="logged_in">Logged In - 普通用户课（需登录可见）</option>
      </select>
      <div style={hintStyle}>默认公开课；普通用户只能发布公开课或普通用户课。</div>

      <label style={labelStyle}>先修要求</label>
      <input value={prereq} onChange={e => setPrereq(e.target.value)} placeholder="没有要求可留空" style={inputStyle} />
      <div style={hintStyle}>选填。没有要求可留空，系统默认显示“无”。</div>

      <label style={labelStyle}>标签</label>
      <input value={chips} onChange={e => setChips(e.target.value)} placeholder="例如：ChatGPT, 剪辑, 提示词" style={inputStyle} />
      <div style={hintStyle}>选填。多个标签用逗号隔开，会显示在详情页右侧。</div>

      <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
        <button type="button" onClick={() => handleSubmit(false)} disabled={saving} style={{ flex: 1, padding: 12, background: 'transparent', border: '1px solid var(--cyan)', color: 'var(--cyan)', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>
          {saving ? '处理中...' : '保存草稿'}
        </button>
        <button type="button" onClick={() => handleSubmit(true)} disabled={saving} style={{ flex: 1, padding: 12, background: 'var(--cyan)', color: '#05070d', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer', border: 'none' }}>
          {saving ? '处理中...' : '提交审核'}
        </button>
      </div>
    </div>
  )
}