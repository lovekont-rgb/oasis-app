import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import CourseReviewClient from './CourseReviewClient'

export const instant = false

export default async function AdminCourseReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ revision?: string }>
}) {
  const admin = await requireAdmin()
  if (!admin.ok) redirect('/login')

  const { id } = await params
  const sp = await searchParams
  const courseId = Number(id)
  const revisionId = sp.revision ? Number(sp.revision) : undefined
  const isRevision = !!revisionId

  const supabase = await createClient()

  const { data: course } = await supabase.from('courses').select('*').eq('id', courseId).single()
  if (!course) notFound()

  let revision: any = null
  if (revisionId) {
    const { data } = await supabase
      .from('course_revisions')
      .select('*')
      .eq('id', revisionId)
      .eq('course_id', courseId)
      .single()
    if (!data) notFound()
    revision = data
  }

  const data = revision ? { ...course, ...revision } : course
  const canReview = revision ? revision.status === 'pending' : course.status === 'pending'

  // 作者 / 大模块
  let authorName = '官方'
  if (data.author_id) {
    const { data: profile } = await supabase.from('profiles').select('username').eq('id', data.author_id).single()
    authorName = profile?.username || '未知用户'
  }
  let groupName = '未分组'
  if (data.group_id) {
    const { data: group } = await supabase.from('course_groups').select('name').eq('id', data.group_id).single()
    groupName = group?.name || '未分组'
  }

  // 解析私有文件为临时预览链接
  const chapters = JSON.parse(JSON.stringify(data.chapters || []))
  for (const ch of chapters) {
    for (const lesson of ch.lessons || []) {
      if (typeof lesson.url === 'string' && lesson.url.startsWith('private://')) {
        const path = lesson.url.slice('private://'.length)
        const { data: signed } = await supabase.storage.from('course-submissions').createSignedUrl(path, 3600)
        lesson.url = signed?.signedUrl || ''
        lesson.isPrivate = true
      }
    }
  }

  const accessLabel =
    data.access_level === 'logged_in' ? '普通用户课（需登录）'
    : data.access_level === 'advanced' ? '进阶课'
    : data.access_level === 'private' ? '内部课'
    : '公开课'

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <Link href="/admin/review" style={{ color: 'var(--cyan)', textDecoration: 'none', fontSize: 14 }}>
          ← 返回审核列表
        </Link>
      </div>

      <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
        {isRevision ? '审核课程修改' : '审核新课程'}
      </h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 20 }}>
        作者：{authorName} · 大模块：{groupName} · 访问级别：{accessLabel}
      </p>

      {isRevision && (
        <div className="ui-card" style={{ padding: 20, marginBottom: 20, borderColor: 'var(--warn)' }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--warn)', marginBottom: 8 }}>
            当前线上版本（旧版，审核期间继续展示）
          </h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            标题：{course.title} · 简介：{course.description || '无'}
          </p>
        </div>
      )}

      <div className="ui-card" style={{ padding: 24, marginBottom: 20 }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 12 }}>
          {data.icon} {data.title}
        </h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>{data.description}</p>
        <div style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>
          {data.detailed_description || '暂无详细介绍'}
        </div>
      </div>

      <div className="ui-card" style={{ padding: 24, marginBottom: 20 }}>
        <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: 16, color: 'var(--text-primary)' }}>
          课程目录
        </h3>
        {chapters.length === 0 ? (
          <p style={{ color: 'var(--text-dim)' }}>暂无章节</p>
        ) : (
          chapters.map((ch: any, cIdx: number) => (
            <div key={cIdx} style={{ marginBottom: 20 }}>
              <h4 style={{ color: 'var(--cyan)', fontWeight: 700, marginBottom: 8 }}>{ch.chapterTitle}</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(ch.lessons || []).map((lesson: any, lIdx: number) => (
                  <div
                    key={lIdx}
                    style={{
                      padding: '12px 16px',
                      background: 'var(--bg-void)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 8,
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <span style={{ color: 'var(--text-primary)', fontSize: 14 }}>
                        {lesson.type === 'video' ? '▶' : lesson.type === 'doc' ? '📄' : '📝'} {lesson.title}
                      </span>
                      <span style={{ marginLeft: 8, fontSize: 12, color: 'var(--text-dim)' }}>
                        {lesson.type === 'article' ? '图文' : lesson.type === 'video' ? '视频' : '文档'}
                      </span>
                    </div>
                    {lesson.type === 'article' ? (
                      <span style={{ color: 'var(--text-dim)', fontSize: 12 }}>
                        正文 {((lesson.content || '').length)} 字
                      </span>
                    ) : lesson.url ? (
                      <a
                        href={lesson.url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: 'var(--cyan)', fontSize: 12 }}
                      >
                        {lesson.isPrivate ? '预览私有文件 ↗' : '打开资源 ↗'}
                      </a>
                    ) : (
                      <span style={{ color: '#ff4444', fontSize: 12 }}>未上传资源</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {canReview ? (
        <CourseReviewClient courseId={courseId} revisionId={revisionId} isRevision={isRevision} />
      ) : (
        <div className="ui-card" style={{ padding: 20, color: 'var(--text-secondary)' }}>
          当前不在待审状态，无法操作。
          <Link href="/admin/review" style={{ color: 'var(--cyan)', marginLeft: 8 }}>返回审核列表</Link>
        </div>
      )}
    </div>
  )
}