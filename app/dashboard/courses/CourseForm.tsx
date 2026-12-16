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
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)

  const [title, setTitle] = useState(initialCourse?.title || '')
  const [icon, setIcon] = useState(initialCourse?.icon || '📚')
  const [meta, setMeta] = useState(initialCourse?.meta || '')
  const [description, setDescription] = useState(initialCourse?.description || '')
  const [detailedDescription, setDetailedDescription] = useState(initialCourse?.detailed_description || '')
  const [prereq, setPrereq] = useState(initialCourse?.prereq || '无')
  const [groupId, setGroupId] = useState(initialCourse?.group_id ? String(initialCourse.group_id) : '')
  const [accessLevel, setAccessLevel] = useState(
    ['public', 'logged_in'].includes(initialCourse?.access_level) ? initialCourse.access_level : 'public'
  )
  const [syllabus, setSyllabus] = useState((initialCourse?.syllabus || []).join('\n'))
  const [chips, setChips] = useState((initialCourse?.chips || []).join(', '))
  const [chapters, setChapters] = useState<any[]>(initialCourse?.chapters || [])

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
    n[cIdx].lessons.push({ title: '新课时', type: 'video', url: '' })
    setChapters(n)
  }
  const deleteChapter = (cIdx: number) => setChapters(chapters.filter((_, i) => i !== cIdx))
  const deleteLesson = (cIdx: number, lIdx: number) => {
    const n = [...chapters]
    n[cIdx].lessons = n[cIdx].lessons.filter((_: any, i: number) => i !== lIdx)
    setChapters(n)
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, cIdx: number, lIdx: number, type: string) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    const ext = file.name.split('.').pop()
    const path = `${userId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`
    const { error } = await supabase.storage.from('course-submissions').upload(path, file)
    if (error) {
      toast.error('上传失败：' + error.message)
    } else {
      const n = [...chapters]
      n[cIdx].lessons[lIdx].url = `private://${path}`
      n[cIdx].lessons[lIdx].type = type
      setChapters(n)
      toast.success('上传成功，审核通过后自动公开')
    }
    setUploading(false)
  }

  const handleSubmit = async (submit: boolean) => {
    setSaving(true)
    const payload = {
      title, icon, meta, description,
      detailed_description: detailedDescription,
      prereq,
      group_id: groupId ? Number(groupId) : null,
      access_level: accessLevel,
      syllabus: syllabus.split('\n').map((s: string) => s.trim()).filter(Boolean),
      chips: chips.split(/[,，]/).map((s: string) => s.trim()).filter(Boolean),
      chapters,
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
                    onChange={e => { const n = [...chapters]; n[cIdx].lessons[lIdx].type = e.target.value; n[cIdx].lessons[lIdx].url = ''; n[cIdx].lessons[lIdx].content = ''; setChapters(n) }}
                    style={{ ...inputStyle, width: 100, marginBottom: 0, fontSize: 12 }}
                  >
                    <option value="video">视频</option>
                    <option value="doc">文档/PDF</option>
                    <option value="article">图文专栏</option>
                  </select>
                  <button type="button" onClick={() => deleteLesson(cIdx, lIdx)} style={{ padding: '0 10px', height: 36, background: 'transparent', border: '1px solid #ff4444', color: '#ff4444', borderRadius: 6, cursor: 'pointer', fontSize: 12 }}>删除节</button>
                </div>

                {lesson.type === 'article' ? (
                  <textarea
                    value={lesson.content || ''}
                    onChange={e => { const n = [...chapters]; n[cIdx].lessons[lIdx].content = e.target.value; setChapters(n) }}
                    placeholder="图文专栏内容（支持 Markdown）"
                    rows={5}
                    style={{ ...inputStyle, marginBottom: 0, fontSize: 12, resize: 'vertical' }}
                  />
                ) : (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="file" accept={lesson.type === 'video' ? 'video/*' : '.pdf,.doc,.docx'} onChange={e => handleFileUpload(e, cIdx, lIdx, lesson.type)} style={{ fontSize: 11, flex: 1 }} />
                    <span style={{ fontSize: 11, color: 'var(--cyan)', maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {lesson.url ? '已上传 ✓' : '未上传'}
                    </span>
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
        <button type="button" onClick={() => handleSubmit(false)} disabled={saving || uploading} style={{ flex: 1, padding: 12, background: 'transparent', border: '1px solid var(--cyan)', color: 'var(--cyan)', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>
          保存草稿
        </button>
        <button type="button" onClick={() => handleSubmit(true)} disabled={saving || uploading} style={{ flex: 1, padding: 12, background: 'var(--cyan)', color: '#05070d', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer', border: 'none' }}>
          {saving || uploading ? '处理中...' : '提交审核'}
        </button>
      </div>
    </div>
  )
}