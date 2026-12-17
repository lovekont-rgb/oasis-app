'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createCourse, updateCourse, deleteCourseAction } from './actions'
import { createClient } from '@/lib/supabase/client'
import { toast } from '@/app/components/Toast'

export default function CoursesClient({
  initialCourses,
  groups,
  statsMap = {},
}: {
  initialCourses: any[]
  groups: any[]
  statsMap?: Record<number, any>
}) {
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

  const validateForm = (formEl: HTMLFormElement): string | null => {
    const fd = new FormData(formEl)
    const title = String(fd.get('title') || '').trim()
    const groupId = String(fd.get('group_id') || '').trim()
    const description = String(fd.get('description') || '').trim()

    if (!title) return '请填写课程名称'
    if (!groupId) return '请选择所属大模块'
    if (!description) return '请填写简短介绍'

    if (!Array.isArray(chapters) || chapters.length === 0) {
      return '课程目录至少需要添加 1 个大章'
    }

    for (let cIdx = 0; cIdx < chapters.length; cIdx++) {
      const chap = chapters[cIdx]
      if (!chap.chapterTitle?.trim()) return `第 ${cIdx + 1} 章缺少大章标题`
      if (!chap.lessons || chap.lessons.length === 0) return `第 ${cIdx + 1} 章至少需要 1 个课时`

      for (let lIdx = 0; lIdx < chap.lessons.length; lIdx++) {
        const lesson = chap.lessons[lIdx]
        const label = `第 ${cIdx + 1} 章第 ${lIdx + 1} 节`
        if (!lesson.title?.trim()) return `${label}缺少课时标题`
        if (lesson.type === 'video' || lesson.type === 'doc') {
          if (!lesson.url) return `${label}「${lesson.title}」还未上传文件`
        } else if (lesson.type === 'article') {
          if (!lesson.content?.trim()) return `${label}「${lesson.title}」缺少图文正文`
        }
      }
    }
    return null
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (uploading) {
      toast.warning('正在上传文件，请稍候')
      return
    }
    const errMsg = validateForm(e.currentTarget)
    if (errMsg) {
      toast.warning(errMsg)
      return
    }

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
    newChapters[cIdx].lessons.push({ title: '新课时', type: 'video', url: '', content: '' })
    setChapters(newChapters)
  }

  const deleteChapter = (cIdx: number) => {
    setChapters(chapters.filter((_, index) => index !== cIdx))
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
        <h3 style={{ fontSize: '1.2rem', marginBottom: 6, color: 'var(--cyan)' }}>
          {editingId ? '编辑课程' : '发布新课程（官方，免审核）'}
        </h3>
        <p style={{ fontSize: 11, color: 'var(--text-dim)', marginBottom: 16 }}>
          带 <span style={{ color: '#ff4444' }}>*</span> 为必填项；选填项不填会自动使用默认值。
        </p>
        <form ref={formRef} onSubmit={handleSubmit} key={editingId || 'new'}>
          <div style={{ display: 'flex', gap: '12px' }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>课程名称{reqMark}</label>
              <input name="title" defaultValue={formData.title} placeholder="课程名称" style={inputStyle} />
              <div style={hintStyle}>示例：AI 视频从零到接单。建议 10–20 字，清楚说明学什么。</div>
            </div>
            <div style={{ width: 90 }}>
              <label style={labelStyle}>图标</label>
              <input name="icon" defaultValue={formData.icon} placeholder="📚" style={{ ...inputStyle, textAlign: 'center' }} />
              <div style={{ ...hintStyle, textAlign: 'center' }}>选填，默认 📚</div>
            </div>
          </div>

          <label style={labelStyle}>所属大模块{reqMark}</label>
          <select name="group_id" defaultValue={formData.group_id || ''} style={{ ...inputStyle, cursor: 'pointer' }}>
            <option value="">-- 选择所属大模块 --</option>
            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <div style={hintStyle}>选择最接近的能力分类，决定课程在哪个大模块下展示。</div>

          <label style={labelStyle}>课时/标签</label>
          <input name="meta" defaultValue={formData.meta} placeholder="例如：48 课时 · 核心必修" style={inputStyle} />
          <div style={hintStyle}>选填。例如：48 课时 · 核心必修；不填不影响发布。</div>

          <label style={labelStyle}>简短介绍{reqMark}</label>
          <textarea name="description" defaultValue={formData.description} placeholder="用 1–2 句话说明学完能做什么" rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
          <div style={hintStyle}>会显示在课程列表和详情页顶部，建议写清楚：讲什么、适合谁、学完能做什么。</div>

          <label style={labelStyle}>详细介绍</label>
          <textarea name="detailed_description" defaultValue={formData.detailed_description} placeholder="补充课程亮点、适合人群、学习收获" rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
          <div style={hintStyle}>选填。不填时详情页会自动使用简短介绍。</div>

          <label style={labelStyle}>核心大纲</label>
          <textarea name="syllabus" defaultValue={formData.syllabus} placeholder="每行一条，例如：提示词基础结构 / 图生视频工作流" rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
          <div style={hintStyle}>选填。每行写一条大纲；不填则详情页不显示大纲卡片。</div>

          <div style={{ border: '1px solid var(--border-subtle)', padding: '16px', borderRadius: '8px', marginBottom: '12px', background: 'rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <div>
                <h4 style={{ fontWeight: 'bold', fontSize: 14 }}>课程目录构建器{reqMark}</h4>
                <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 2 }}>
                  至少 1 个大章 + 1 个课时；每节课标题和内容都要完整。
                </div>
              </div>
              <button type="button" onClick={addChapter} style={{ background: 'var(--cyan)', color: 'black', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 700 }}>+ 添加大章</button>
            </div>

            {chapters.length === 0 && (
              <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-dim)', fontSize: 12 }}>
                还没有章节，点击右上角「+ 添加大章」开始创建目录。
              </div>
            )}

            {chapters.map((chap, cIdx) => (
              <div key={cIdx} style={{ marginTop: 12, marginBottom: '16px', padding: '12px', border: '1px dashed var(--border-subtle)', borderRadius: '6px' }}>
                <label style={{ ...labelStyle, fontSize: 12 }}>第 {cIdx + 1} 章标题{reqMark}</label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: 4 }}>
                  <input
                    value={chap.chapterTitle}
                    onChange={(e) => { const n = [...chapters]; n[cIdx].chapterTitle = e.target.value; setChapters(n) }}
                    placeholder="例如：第一章 · 基础"
                    style={{ ...inputStyle, fontWeight: 'bold', flex: 1 }}
                  />
                  <button
                    type="button"
                    onClick={() => deleteChapter(cIdx)}
                    style={{ padding: '0 12px', height: '40px', background: 'transparent', border: '1px solid #ff4444', color: '#ff4444', borderRadius: '8px', cursor: 'pointer', fontSize: '12px' }}
                  >
                    删除章
                  </button>
                </div>
                <div style={hintStyle}>建议按阶段命名，例如：第一章 · 基础。</div>

                {(chap.lessons || []).map((lesson: any, lIdx: number) => (
                  <div key={lIdx} style={{ marginLeft: '12px', marginBottom: '12px', padding: '10px', background: 'rgba(255,255,255,0.04)', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '4px' }}>
                      <input value={lesson.title} onChange={(e) => { const n = [...chapters]; n[cIdx].lessons[lIdx].title = e.target.value; setChapters(n) }} placeholder="课时标题" style={{ ...inputStyle, flex: 1, fontSize: '12px' }} />
                      <select value={lesson.type} onChange={(e) => { const n = [...chapters]; n[cIdx].lessons[lIdx].type = e.target.value; n[cIdx].lessons[lIdx].url = ''; n[cIdx].lessons[lIdx].content = ''; setChapters(n) }} style={{ ...inputStyle, width: '120px', fontSize: '12px' }}>
                        <option value="video">视频</option>
                        <option value="doc">文档 / PDF / 图片</option>
                        <option value="article">图文专栏</option>
                      </select>
                      <button type="button" onClick={() => deleteLesson(cIdx, lIdx)} style={{ padding: '0 10px', height: '36px', background: 'transparent', border: '1px solid #ff4444', color: '#ff4444', borderRadius: '6px', cursor: 'pointer', fontSize: '12px' }}>删除节</button>
                    </div>
                    <div style={hintStyle}>课时标题必填，例如：1.1 认识工具与工作流。</div>

                    {lesson.type === 'article' ? (
                      <>
                        <label style={{ ...labelStyle, fontSize: 12 }}>图文正文{reqMark}</label>
                        <textarea
                          value={lesson.content || ''}
                          onChange={(e) => { const n = [...chapters]; n[cIdx].lessons[lIdx].content = e.target.value; setChapters(n) }}
                          placeholder="在此输入图文专栏内容（支持 Markdown 格式）"
                          rows={6}
                          style={{ ...inputStyle, marginBottom: 4, fontSize: '12px', resize: 'vertical' }}
                        />
                        <div style={hintStyle}>必填。直接输入正文即可，也可使用图片链接或 Markdown 图片语法。</div>
                      </>
                    ) : (
                      <>
                        <label style={{ ...labelStyle, fontSize: 12 }}>
                          {lesson.type === 'video' ? '视频文件' : '文档 / PDF / 图片文件'}{reqMark}
                        </label>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <input type="file" accept={lesson.type === 'video' ? 'video/*' : '.pdf,.doc,.docx,image/*'} onChange={(e) => handleFileUpload(e, cIdx, lIdx, lesson.type as any)} style={{ fontSize: '11px', flex: 1 }} />
                          <span style={{ fontSize: '11px', color: lesson.url ? 'var(--green)' : 'var(--cyan)', maxWidth: '100px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {lesson.url ? '已上传 ✓' : '未上传'}
                          </span>
                        </div>
                        <div style={hintStyle}>必填。选择文件后等待右上角状态变成「已上传 ✓」。</div>
                      </>
                    )}
                  </div>
                ))}

                <button type="button" onClick={() => addLesson(cIdx)} style={{ marginLeft: '12px', background: 'transparent', border: '1px solid var(--border-subtle)', color: 'white', padding: '5px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px' }}>+ 添加课时</button>
              </div>
            ))}
          </div>

          <label style={labelStyle}>访问级别</label>
          <select name="access_level" defaultValue={formData.access_level || 'public'} style={{ ...inputStyle, cursor: 'pointer' }}>
            <option value="public">Public - 公开课（所有人可见）</option>
            <option value="logged_in">Logged In - 普通用户课（需登录可见）</option>
            <option value="advanced">Advanced - 进阶课（需产出解锁）</option>
            <option value="private">Private - 内部课（仅管理员）</option>
          </select>
          <div style={hintStyle}>默认公开课。管理员可选择全部 4 种级别。</div>

          <label style={labelStyle}>先修要求</label>
          <input name="prereq" defaultValue={formData.prereq} placeholder="没有要求可留空" style={inputStyle} />
          <div style={hintStyle}>选填。没有要求可留空，系统默认显示“无”。</div>

          <label style={labelStyle}>标签</label>
          <input name="chips" defaultValue={formData.chips} placeholder="例如：ChatGPT, 剪辑" style={inputStyle} />
          <div style={hintStyle}>选填。多个标签用逗号隔开，会显示在详情页右侧。</div>

          <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
            <button type="submit" disabled={uploading} style={{ flex: 1, padding: '12px', background: 'var(--cyan)', color: '#05070d', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', border: 'none' }}>
              {uploading ? '正在上传文件...' : (editingId ? '保存修改' : '确认发布')}
            </button>
            {editingId && <button type="button" onClick={handleCancelEdit} style={{ padding: '12px', background: 'transparent', border: '1px solid var(--border-subtle)', color: 'white', borderRadius: '8px', cursor: 'pointer' }}>取消</button>}
          </div>
        </form>
      </div>

      {/* 右侧列表 */}
      <div className="ui-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', gap: 12, flexWrap: 'wrap' }}>
          <h3 style={{ fontSize: '1.2rem', margin: 0 }}>全部课程 ({initialCourses.length})</h3>
          <Link href="/admin/course-stats" style={{ fontSize: 12, color: 'var(--cyan)', textDecoration: 'none', border: '1px solid var(--cyan)', padding: '4px 10px', borderRadius: 100 }}>
            查看课程学习统计 →
          </Link>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '800px', overflowY: 'auto' }}>
          {initialCourses.map((course) => {
            const st = statusTag(course)
            const stat = statsMap[course.id]
            return (
              <div key={course.id} style={{ padding: '16px', background: 'var(--bg-void)', border: '1px solid var(--border-subtle)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <h4 style={{ fontWeight: 'bold' }}>{course.title}</h4>
                  <p style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 4 }}>
                    作者：{course.author_name} · 状态：<span style={{ color: st.color }}>{st.text}</span>
                  </p>
                  {stat && (
                    <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                      学习人数 <b style={{ color: 'var(--cyan)' }}>{stat.learner_count}</b> · 打卡 <b style={{ color: 'var(--cyan)' }}>{stat.checkin_count}</b> 次 · 完课 <b style={{ color: 'var(--green)' }}>{stat.completed_count}</b> 人
                    </p>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <Link href={`/admin/course-stats/${course.id}`} style={{ background: 'transparent', border: '1px solid var(--green)', color: 'var(--green)', padding: '6px 12px', borderRadius: '6px', textDecoration: 'none', fontSize: '12px' }}>
                    查看统计
                  </Link>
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