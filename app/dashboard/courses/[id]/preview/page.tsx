import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'

export const instant = false

async function resolveChapters(supabase: any, chapters: any[]) {
  const result = JSON.parse(JSON.stringify(chapters || []))
  for (const ch of result) {
    for (const lesson of ch.lessons || []) {
      if (typeof lesson.url === 'string' && lesson.url.startsWith('private://')) {
        const path = lesson.url.slice('private://'.length)
        const { data } = await supabase.storage.from('course-submissions').createSignedUrl(path, 3600)
        lesson.url = data?.signedUrl || ''
        lesson.isPrivate = true
      }
    }
  }
  return result
}

export default async function PreviewCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const courseId = Number(id)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const admin = await requireAdmin()
  const { data: course } = await supabase.from('courses').select('*').eq('id', courseId).single()
  if (!course) notFound()
  if (course.author_id !== user.id && !admin.ok) notFound()

  let revision: any = null
  if (course.status === 'approved') {
    const { data } = await supabase
      .from('course_revisions')
      .select('*')
      .eq('course_id', courseId)
      .in('status', ['draft', 'pending', 'rejected'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    revision = data
  }

  const data = revision ? { ...course, ...revision } : course
  const chapters = await resolveChapters(supabase, data.chapters || [])

  return (
    <main className="page-container">
      <div style={{ marginBottom: 24 }}>
        <Link href="/dashboard/courses" style={{ color: 'var(--cyan)', textDecoration: 'none' }}>← 返回我的课程</Link>
      </div>
      <div className="ui-badge"><span className="ui-badge-dot" />PREVIEW</div>
      <h1 className="ui-title" style={{ fontSize: '2.2rem' }}>{data.title}</h1>
      <p className="ui-subtitle">{data.description}</p>

      <div className="ui-card" style={{ marginBottom: 24 }}>
        <h3 style={{ fontSize: 18, marginBottom: 12 }}>课程介绍</h3>
        <p style={{ color: 'var(--text-secondary)', lineHeight: 1.8 }}>{data.detailed_description || '暂无详细介绍'}</p>
      </div>

      <h3 style={{ fontSize: 18, marginBottom: 16 }}>课程目录</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {chapters.map((ch: any, cIdx: number) => (
          <div key={cIdx}>
            <h4 style={{ color: 'var(--cyan)', marginBottom: 8 }}>{ch.chapterTitle}</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(ch.lessons || []).map((lesson: any, lIdx: number) => (
                <div key={lIdx} className="ui-card" style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {lesson.type === 'video' ? '▶' : lesson.type === 'doc' ? '📄' : '📝'} {lesson.title}
                    {lesson.isPrivate && <span style={{ color: 'var(--warn)', fontSize: 12, marginLeft: 8 }}>私有资源（审核后公开）</span>}
                  </span>
                  {lesson.url ? (
                    <a href={lesson.url} target="_blank" rel="noreferrer" style={{ color: 'var(--cyan)', fontSize: 12 }}>预览资源 ↗</a>
                  ) : (
                    <span style={{ color: 'var(--text-dim)', fontSize: 12 }}>未上传资源</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </main>
  )
}