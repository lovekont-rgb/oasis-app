'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createCourse, updateCourse, deleteCourseAction } from './actions'
import { createClient } from '@/lib/supabase/client'
import { toast } from '@/app/components/Toast'

export default function CoursesClient({ initialCourses, groups }: { initialCourses: any[], groups: any[] }) {
  const formRef = useRef<HTMLFormElement>(null)
  const router = useRouter()
  const supabase = createClient()

  const [editingId, setEditingId] = useState<number | null>(null)
  const [formData, setFormData] = useState<any>({})
  const [chapters, setChapters] = useState<any[]>([])
  const [uploading, setUploading] = useState(false)

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px',
    borderRadius: '8px',
    border: '1px solid var(--border-subtle)',
    background: 'var(--bg-void)',
    color: 'white',
    marginBottom: '12px',
  }

  const handleEditClick = (course: any) => {
    setEditingId(course.id)
    setFormData({
      ...course,
      syllabus: course.syllabus?.join('\n') || '',
      chips: course.chips?.join(', ') || '',
      group_id: course.group_id || '',
    })
    setChapters(course.chapters || [])
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setFormData({})
    setChapters([])
    formRef.current?.reset()
  }

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    chapterIndex: number,
    lessonIndex: number,
    type: 'video' | 'doc'
  ) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    const fileExt = file.name.split('.').pop()
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`
    const { error } = await supabase.storage.from('course-assets').upload(fileName, file)

    if (error) {
      toast.error('上传失败: ' + error.message)
    } else {
      const { data: { publicUrl } } = supabase.storage.from('course-assets').getPublicUrl(fileName)
      const newChapters = [...chapters]
      newChapters[chapterIndex].lessons[lessonIndex].url = publicUrl
      newChapters[chapterIndex].lessons[lessonIndex].type = type
      setChapters(newChapters)
      toast.success('上传成功！')
    }
    setUploading(false)
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    data.append('chapters', JSON.stringify(chapters))

    try {
      const result = editingId ? await updateCourse(editingId, data) : await createCourse(data)
      if (result.success) {
        toast.success(editingId ? '课程修改成功！' : '课程发布成功！')
        handleCancelEdit()
        router.refresh()
      } else {
        toast.error('操作失败: ' + result.error)
      }
    } catch (err: any) {
      toast.error('请求异常: ' + err.message)
    }
  }

  const addChapter = () => setChapters([...chapters, { chapterTitle: '新章节', lessons: [] }])

  const addLesson = (cIdx: number) => {
    const newChapters = [...chapters]
    newChapters[cIdx].lessons = newChapters[cIdx].lessons || []
    newChapters[cIdx].lessons.push({ title: '新课时', type: 'video', url: '' })
    setChapters(newChapters)
  }

  const deleteChapter = (cIdx: number) => {
    const newChapters = chapters.filter((_, index) => index !== cIdx)
    setChapters(newChapters)
  }

  const deleteLesson = (cIdx: number, lIdx: number) => {
    const newChapters = [...chapters]
    newChapters[cIdx].lessons = newChapters[cIdx].lessons.filter((_: any, index: number) => index !== lIdx)
    setChapters(newChapters)
  }

  const statusTag = (course: any) => {
    if (course.status === 'approved') return { text: '已发布', color: 'var(--green)' }
    if (course.status === 'pending') return { text: '审核中', color: 'var(--warn)' }
    if (course.status === 'rejected') return { text: '已驳回', color: '#ff4444' }
    return { text: '草稿', color: 'var(--text-dim)' }
  }

  return (
    <div className="admin-responsive-grid">
      {/* 左侧表单（管理员新建默认直接发布） */}
      <div className="ui-card" style={{ height: 'fit-content', maxHeight: '90vh', overflowY: 'auto' }}>
        <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', color: 'var(--cyan)' }}>
          {editingId ? '编辑课程' : '发布新课程（官方，免审核）'}
        </h3>
        <form ref={formRef} onSubmit={handleSubmit} key={editingId || 'new'}>
          <div style={{ display: 'flex', gap: '12px' }}>
            <input name="title" defaultValue={formData.title} placeholder="课程名称" required style={{ ...inputStyle, flex: 1 }} />
            <input name="icon" defaultValue={formData.icon} placeholder="图标" required style={{ ...inputStyle, width: '80px', textAlign: 'center' }} />
          </div>

          <select name="group_id" defaultValue={formData.group_id || ''} required style={{ ...inputStyle, cursor: 'pointer' }}>
            <option value="">-- 选择所属大模块 --</option>
            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>

          <input name="meta" defaultValue={formData.meta} placeholder="课时/标签 (例如: 48 课时 · 核心必修)" required style={inputStyle} />
          <textarea name="description" defaultValue={formData.description} placeholder="简短介绍..." required rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
          <textarea name="detailed_description" defaultValue={formData.detailed_description} placeholder="详细介绍..." rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
          <textarea name="syllabus" defaultValue={formData.syllabus} placeholder="核心大纲 (每行一条)" required rows={3} style={{ ...inputStyle, resize: 'vertical' }} />

          <div style={{ border: '1px solid var(--border-subtle)', padding: '16px', borderRadius: '8px', marginBottom: '16px', background: 'rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
              <h4 style={{ fontWeight: 'bold' }}>课程目录构建器</h4>
              <button type="button" onClick={addChapter} style={{ background: 'var(--cyan)', color: 'black', border: 'none', padding: '4px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>+ 添加大章</button>
            </div>

            {chapters.map((chap, cIdx) => (
              <div key={cIdx} style={{ marginBottom: '16px', padding: '12px', border: '1px dashed var(--border-subtle)', borderRadius: '6px' }}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
                  <input
                    value={chap.chapterTitle}
                    onChange={(e) => { const n = [...chapters]; n[cIdx].chapterTitle = e.target.value; setChapters(n) }}
                    placeholder="大章标题"
                    style={{ ...inputStyle, fontWeight: 'bold', marginBottom: 0, flex: 1 }}
                  />
                  <button
                    type="button"
                    onClick={() => deleteChapter(cIdx)}
                    style={{ padding: '0 12px', height: '40px', background: 'transparent', border: '1px solid #ff4444', color: '#ff4444', borderRadius: '8px', cursor: 'pointer', fontSize: '12px' }}
                  >
                    删除章
                  </button>
                </div>

                {(chap.lessons || []).map((lesson: any, lIdx: number) => (
                  <div key={lIdx} style={{ marginLeft: '16px', marginBottom: '8px', padding: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px' }}>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '4px' }}>
                      <input value={lesson.title} onChange={(e) => { const n = [...chapters]; n[cIdx].lessons[lIdx].title = e.target.value; setChapters(n) }} placeholder="课时标题" style={{ ...inputStyle, marginBottom: 0, flex: 1, fontSize: '12px' }} />
                      <select value={lesson.type} onChange={(e) => { const n = [...chapters]; n[cIdx].lessons[lIdx].type = e.target.value; n[cIdx].lessons[lIdx].url = ''; n[cIdx].lessons[lIdx].content = ''; setChapters(n) }} style={{ ...inputStyle, width: '100px', marginBottom: 0, fontSize: '12px' }}>
                        <option value="video">视频</option>
                        <option value="doc">文档/PDF</option>
                        <option value="article">图文专栏</option>
                      </select>
                      <button type="button" onClick={() => deleteLesson(cIdx, lIdx)} style={{ padding: '0 10px', height: '36px', background: 'transparent', border: '1px solid #ff4444', color: '#ff4444', borderRadius: '6px', cursor: 'pointer', fontSize: '12px' }}>删除节</button>
                    </div>

                    {lesson.type === 'article' ? (
                      <textarea
                        value={lesson.content || ''}
                        onChange={(e) => { const n = [...chapters]; n[cIdx].lessons[lIdx].content = e.target.value; setChapters(n) }}
                        placeholder="在此输入图文专栏内容（支持 Markdown 格式）"
                        rows={6}
                        style={{ ...inputStyle, marginBottom: 0, fontSize: '12px', resize: 'vertical' }}
                      />
                    ) : (
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <input type="file" accept={lesson.type === 'video' ? 'video/*' : '.pdf,.doc,.docx'} onChange={(e) => handleFileUpload(e, cIdx, lIdx, lesson.type as any)} style={{ fontSize: '11px', flex: 1 }} />
                        <span style={{ fontSize: '11px', color: 'var(--cyan)', maxWidth: '100px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {lesson.url ? '已上传 ✓' : '未上传'}
                        </span>
                      </div>
                    )}
                  </div>
                ))}

                <button type="button" onClick={() => addLesson(cIdx)} style={{ marginLeft: '16px', background: 'transparent', border: '1px solid var(--border-subtle)', color: 'white', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px' }}>+ 添加课时</button>
              </div>
            ))}
          </div>

          <select name="access_level" defaultValue={formData.access_level || 'public'} style={{ ...inputStyle, cursor: 'pointer' }}>
            <option value="public">Public - 公开课（所有人可见）</option>
            <option value="logged_in">Logged In - 普通用户课（需登录可见）</option>
            <option value="advanced">Advanced - 进阶课（需产出解锁）</option>
            <option value="private">Private - 内部课（仅管理员）</option>
          </select>

          <input name="prereq" defaultValue={formData.prereq} placeholder="先修要求" required style={inputStyle} />
          <input name="chips" defaultValue={formData.chips} placeholder="标签 (逗号隔开)" required style={inputStyle} />

          <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
            <button type="submit" disabled={uploading} style={{ flex: 1, padding: '12px', background: 'var(--cyan)', color: '#05070d', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', border: 'none' }}>
              {uploading ? '正在上传文件...' : (editingId ? '保存修改' : '确认发布')}
            </button>
            {editingId && <button type="button" onClick={handleCancelEdit} style={{ padding: '12px', background: 'transparent', border: '1px solid var(--border-subtle)', color: 'white', borderRadius: '8px', cursor: 'pointer' }}>取消</button>}
          </div>
        </form>
      </div>

      {/* 右侧列表 */}
      <div className="ui-card">
        <h3 style={{ fontSize: '1.2rem', marginBottom: '20px' }}>全部课程 ({initialCourses.length})</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '800px', overflowY: 'auto' }}>
          {initialCourses.map((course) => {
            const st = statusTag(course)
            return (
              <div key={course.id} style={{ padding: '16px', background: 'var(--bg-void)', border: '1px solid var(--border-subtle)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <h4 style={{ fontWeight: 'bold' }}>{course.title}</h4>
                  <p style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 4 }}>
                    作者：{course.author_name} · 状态：<span style={{ color: st.color }}>{st.text}</span>
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button onClick={() => handleEditClick(course)} style={{ background: 'transparent', border: '1px solid var(--cyan)', color: 'var(--cyan)', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px' }}>编辑</button>
                  <form action={deleteCourseAction}><input type="hidden" name="id" value={course.id} /><button type="submit" style={{ border: '1px solid #ff4444', color: '#ff4444', padding: '6px 12px', borderRadius: '6px', background: 'transparent', cursor: 'pointer' }}>删除</button></form>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}