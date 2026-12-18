'use client'

import { toast } from '@/app/components/Toast'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { markLessonComplete } from './actions'

function formatDuration(seconds: number) {
  if (!seconds || !isFinite(seconds) || isNaN(seconds)) return '--:--'
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function getDocKind(url?: string) {
  if (!url) return 'unknown'
  const clean = url.split('?')[0].split('#')[0].toLowerCase()
  if (clean.endsWith('.pdf')) return 'pdf'
  if (/\.(png|jpe?g|gif|webp|bmp|svg)$/.test(clean)) return 'image'
  if (/\.(mp4|mov|webm|m4v|ogg)$/.test(clean)) return 'video'
  if (/\.(docx?|xlsx?|pptx?)$/.test(clean)) return 'office'
  if (clean.includes('.pdf')) return 'pdf'
  return 'unknown'
}

function renderRichText(raw: string) {
  if (!raw) return ''

  let text = raw
  text = text.replace(/<script[\s\S]*?<\/script>/gi, '')
  text = text.replace(/<style[\s\S]*?<\/style>/gi, '')
  text = text.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
  text = text.replace(/javascript:/gi, '')

  text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_: string, alt: string, url: string) => {
    return `<img src="${url}" alt="${alt}" style="max-width:100%;height:auto;border-radius:12px;margin:16px 0;display:block;border:1px solid rgba(0,212,255,0.2);" />`
  })

  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_: string, label: string, url: string) => {
    return `<a href="${url}" target="_blank" rel="noreferrer" style="color:var(--cyan);text-decoration:underline;">${label}</a>`
  })

  text = text.replace(/^###\s+(.+)$/gm, '<h3 style="font-size:18px;font-weight:700;color:var(--text-primary);margin:24px 0 12px;">$1</h3>')
  text = text.replace(/^##\s+(.+)$/gm, '<h2 style="font-size:22px;font-weight:800;color:var(--text-primary);margin:28px 0 14px;">$1</h2>')
  text = text.replace(/^#\s+(.+)$/gm, '<h1 style="font-size:26px;font-weight:800;color:var(--text-primary);margin:32px 0 16px;">$1</h1>')

  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong style="color:var(--text-primary);">$1</strong>')
  text = text.replace(/`([^`]+)`/g, '<code style="background:rgba(0,212,255,0.1);color:var(--cyan);padding:2px 6px;border-radius:4px;font-size:13px;">$1</code>')

  const blocks = text
    .split(/\n{2,}/)
    .map(block => {
      const trimmed = block.trim()
      if (!trimmed) return ''
      if (/^<(h1|h2|h3|p|div|ul|ol|li|img|video|iframe|table|blockquote)/i.test(trimmed)) {
        return trimmed.replace(/\n/g, '<br/>')
      }
      return `<p style="margin:14px 0;line-height:1.8;">${trimmed.replace(/\n/g, '<br/>')}</p>`
    })
    .join('')

  return blocks
}

export default function LearnClient({
  courseId,
  course,
  userId,
  initialChapter = 0,
  initialLesson = 0,
}: {
  courseId: string
  course: any
  userId: string
  initialChapter?: number
  initialLesson?: number
}) {
  const [currentLesson, setCurrentLesson] = useState<any>(
    course.chapters?.[initialChapter]?.lessons?.[initialLesson] ||
    course.chapters?.[0]?.lessons?.[0] ||
    null
  )
  const [openChapters, setOpenChapters] = useState<number[]>([initialChapter])
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)

  const [completedLessons, setCompletedLessons] = useState<string[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [videoDuration, setVideoDuration] = useState<number>(0)

  useEffect(() => {
    if (!userId) return
    const fetchProgress = async () => {
      const { createClient } = await import('@/lib/supabase/client')
      const supabase = createClient()
      const { data } = await supabase
        .from('learning_progress')
        .select('lesson_title')
        .eq('user_id', userId)
        .eq('course_id', Number(courseId))
      if (data) {
        const unique = Array.from(new Set(data.map((d: any) => d.lesson_title).filter(Boolean)))
        setCompletedLessons(unique)
      }
    }
    fetchProgress()
  }, [courseId, userId])

  useEffect(() => {
    setVideoDuration(0)
  }, [currentLesson?.url, currentLesson?.type])

  const totalLessons = course.chapters?.reduce((acc: number, chap: any) => acc + (chap.lessons?.length || 0), 0) || 0
  const progressPercent = totalLessons === 0 ? 0 : Math.min(100, Math.round((completedLessons.length / totalLessons) * 100))

  const toggleChapter = (index: number) => {
    setOpenChapters(prev => prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index])
  }

  const handleMarkComplete = async () => {
    if (!currentLesson || !userId || completedLessons.includes(currentLesson.title)) return
    setIsSaving(true)

    const minutes = Number(currentLesson.duration_minutes || 0) || 0
    const res = await markLessonComplete(Number(courseId), currentLesson.title, minutes)

    if (res.success) {
      setCompletedLessons(prev => prev.includes(currentLesson.title) ? prev : [...prev, currentLesson.title])
      toast.success('已标记完成学习')
    } else {
      toast.error(res.error || '保存失败')
    }
    setIsSaving(false)
  }

  const isCurrentCompleted = completedLessons.includes(currentLesson?.title)

  const handleSelectLesson = (lesson: any) => {
    setCurrentLesson(lesson)
    setIsSidebarOpen(false)
  }

  const getLessonTypeLabel = (lesson: any) => {
    if (!lesson) return ''
    if (lesson.type === 'video') return '视频'
    if (lesson.type === 'article') return '图文专栏'
    const kind = getDocKind(lesson.url)
    if (kind === 'pdf') return 'PDF'
    if (kind === 'image') return '图片'
    if (kind === 'video') return '视频'
    return '文档'
  }

  const docKind = currentLesson?.type === 'doc' ? getDocKind(currentLesson.url) : ''

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 120px)', background: '#05070d', marginTop: '-20px', position: 'relative' }}>
      {isSidebarOpen && (
        <div
          onClick={() => setIsSidebarOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 90, backdropFilter: 'blur(4px)' }}
        />
      )}

      <aside
        className={`learn-sidebar ${isSidebarOpen ? 'open' : ''}`}
        style={{ width: '320px', borderRight: '1px solid var(--border-subtle)', background: '#080b14', display: 'flex', flexDirection: 'column', zIndex: 100 }}
      >
        <div style={{ padding: '24px', borderBottom: '1px solid var(--border-subtle)', position: 'relative' }}>
          <button
            className="mobile-only-close"
            onClick={() => setIsSidebarOpen(false)}
            style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', color: 'white', fontSize: '24px', cursor: 'pointer', display: 'none' }}
          >
            ✕
          </button>

          <Link href={`/modules/${courseId}`} style={{ fontSize: '12px', color: 'var(--cyan)', textDecoration: 'none', marginBottom: '8px', display: 'block' }}>← 返回课程详情</Link>
          <h2 style={{ fontSize: '18px', fontWeight: 'bold', color: 'white', marginBottom: '16px' }}>{course.title}</h2>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
            <span>学习进度</span>
            <span style={{ color: 'var(--cyan)' }}>{completedLessons.length} / {totalLessons} 课时 ({progressPercent}%)</span>
          </div>
          <div style={{ width: '100%', height: '6px', background: 'var(--border-subtle)', borderRadius: '100px', overflow: 'hidden' }}>
            <div style={{ width: `${progressPercent}%`, height: '100%', background: 'linear-gradient(90deg, var(--cyan), #4ae0ff)', borderRadius: '100px', transition: 'width 0.5s' }}></div>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {course.chapters?.map((chapter: any, cIdx: number) => (
            <div key={cIdx}>
              <div onClick={() => toggleChapter(cIdx)} style={{ padding: '16px 24px', background: 'rgba(255,255,255,0.02)', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', color: 'white', fontWeight: 'bold', fontSize: '14px' }}>
                {chapter.chapterTitle}
                <span>{openChapters.includes(cIdx) ? '−' : '+'}</span>
              </div>

              {openChapters.includes(cIdx) && chapter.lessons.map((lesson: any, lIdx: number) => {
                const isActive = currentLesson?.title === lesson.title
                const isDone = completedLessons.includes(lesson.title)
                return (
                  <div
                    key={lIdx}
                    onClick={() => handleSelectLesson(lesson)}
                    style={{ padding: '12px 24px 12px 40px', fontSize: '13px', cursor: 'pointer', color: isActive ? 'var(--cyan)' : 'var(--text-secondary)', background: isActive ? 'rgba(0, 212, 255, 0.1)' : 'transparent', display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}
                  >
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <span style={{ fontSize: '10px' }}>{lesson.type === 'video' ? '▶' : lesson.type === 'doc' ? '📄' : '📝'}</span> {lesson.title}
                    </div>
                    {isDone && <span style={{ color: 'var(--green)', fontSize: '12px' }}>✓</span>}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </aside>

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <div style={{ flex: 1, background: '#000', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {currentLesson ? (
            currentLesson.type === 'video' ? (
              <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                <video
                  src={currentLesson.url}
                  controls
                  onLoadedMetadata={(e) => setVideoDuration(e.currentTarget.duration)}
                  style={{ width: '100%', maxHeight: '100%', objectFit: 'contain' }}
                />
              </div>
            ) : currentLesson.type === 'doc' ? (
              docKind === 'pdf' ? (
                <iframe
                  src={`${currentLesson.url}#view=FitH`}
                  title={currentLesson.title}
                  style={{ width: '100%', height: '100%', border: 'none', background: '#fff' }}
                />
              ) : docKind === 'image' ? (
                <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px', overflow: 'auto' }}>
                  <img
                    src={currentLesson.url}
                    alt={currentLesson.title}
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 8 }}
                  />
                </div>
              ) : docKind === 'video' ? (
                <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  <video
                    src={currentLesson.url}
                    controls
                    onLoadedMetadata={(e) => setVideoDuration(e.currentTarget.duration)}
                    style={{ width: '100%', maxHeight: '100%', objectFit: 'contain' }}
                  />
                </div>
              ) : currentLesson.content ? (
                <div style={{ flex: 1, overflowY: 'auto', background: '#080b14' }}>
                  <div style={{ width: '100%', maxWidth: '860px', margin: '0 auto', padding: '40px 24px', color: 'white' }}>
                    <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '24px' }}>{currentLesson.title}</h2>
                    <div
                      style={{ lineHeight: 1.8, fontSize: '15px', color: 'var(--text-secondary)' }}
                      dangerouslySetInnerHTML={{ __html: renderRichText(currentLesson.content || '') }}
                    />
                  </div>
                </div>
              ) : (
                <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px', overflow: 'auto' }}>
                  <div style={{ textAlign: 'center', color: 'white', maxWidth: 520 }}>
                    <div style={{ fontSize: '56px', marginBottom: '16px' }}>📄</div>
                    <h3 style={{ fontSize: '22px', marginBottom: '12px' }}>{currentLesson.title}</h3>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>
                      {docKind === 'office'
                        ? 'Word/Office 文档无法在浏览器内直接渲染，请下载后查看。'
                        : '该文档暂不支持浏览器内嵌预览，可下载后查看。'}
                    </p>
                    {currentLesson.url && (
                      <a
                        href={currentLesson.url}
                        download
                        style={{ display: 'inline-block', padding: '12px 28px', background: 'var(--cyan)', color: '#05070d', borderRadius: '100px', fontWeight: 700, textDecoration: 'none' }}
                      >
                        下载文档
                      </a>
                    )}
                  </div>
                </div>
              )
            ) : (
              <div style={{ flex: 1, overflowY: 'auto', background: '#080b14' }}>
                <div style={{ width: '100%', maxWidth: '860px', margin: '0 auto', padding: '40px 24px', color: 'white', minHeight: '100%' }}>
                  <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '24px' }}>{currentLesson.title}</h2>
                  <div
                    style={{ lineHeight: 1.8, fontSize: '15px', color: 'var(--text-secondary)' }}
                    dangerouslySetInnerHTML={{ __html: renderRichText(currentLesson.content || '') }}
                  />
                </div>
              </div>
            )
          ) : (
            <div style={{ flex: 1, display: 'grid', placeItems: 'center', color: 'white' }}>请从左侧目录选择一个课时开始学习</div>
          )}
        </div>

        <div style={{ padding: '20px', borderTop: '1px solid var(--border-subtle)', background: '#080b14', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <button
              className="mobile-only-menu"
              onClick={() => setIsSidebarOpen(true)}
              style={{ padding: '8px 12px', background: 'rgba(255,255,255,0.1)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', display: 'none' }}
            >
              目录
            </button>

            <h3 style={{ fontSize: '16px', color: 'white', margin: 0 }}>
              {currentLesson?.title || '未选择课时'}
            </h3>

            {currentLesson && (
              <span
                style={{
                  fontSize: '12px',
                  padding: '2px 8px',
                  borderRadius: '100px',
                  background: 'rgba(0,212,255,0.1)',
                  color: 'var(--cyan)',
                  border: '1px solid rgba(0,212,255,0.3)',
                  whiteSpace: 'nowrap',
                }}
              >
                {getLessonTypeLabel(currentLesson)}
              </span>
            )}

            {(currentLesson?.type === 'video' || docKind === 'video') && (
              <span
                style={{
                  fontSize: '12px',
                  color: 'var(--text-secondary)',
                  fontFamily: 'Orbitron, sans-serif',
                  whiteSpace: 'nowrap',
                }}
              >
                时长：{formatDuration(videoDuration)}
              </span>
            )}
          </div>

          <button
            onClick={handleMarkComplete}
            disabled={isCurrentCompleted || isSaving}
            style={{ padding: '8px 24px', background: isCurrentCompleted ? 'rgba(60,220,140,0.1)' : 'var(--cyan)', color: isCurrentCompleted ? 'var(--green)' : '#05070d', border: isCurrentCompleted ? '1px solid var(--green)' : 'none', borderRadius: '100px', fontWeight: 'bold', cursor: isCurrentCompleted ? 'default' : 'pointer', transition: '0.3s' }}
          >
            {isSaving ? '保存中...' : isCurrentCompleted ? '✓ 已完成学习' : '标记为已完成'}
          </button>
        </div>
      </main>

      <style dangerouslySetInnerHTML={{__html: `
        @media (max-width: 900px) {
          .learn-sidebar {
            position: fixed;
            top: 0;
            left: 0;
            height: 100vh;
            transform: translateX(-100%);
            transition: transform 0.3s ease;
          }
          .learn-sidebar.open {
            transform: translateX(0);
          }
          .mobile-only-close { display: block !important; }
          .mobile-only-menu { display: block !important; }
        }
      `}} />
    </div>
  )
}