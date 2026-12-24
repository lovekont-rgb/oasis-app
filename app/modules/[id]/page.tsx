import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { Metadata } from 'next'
import { getAdvancedAccess } from '@/lib/advanced-access'
import { isOwnerEmail } from '@/lib/auth/constants'

export const instant = false

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const resolvedParams = await params
  const supabase = await createClient()
  const { data: course } = await supabase
    .from('courses')
    .select('title, description, status')
    .eq('id', resolvedParams.id)
    .single()
  if (!course || course.status !== 'approved') return { title: '课程未找到 - OASIS' }
  return {
    title: `${course.title} - OASIS 课程模块`,
    description: course.description || `学习 ${course.title} 课程，掌握 AIGC 核心交付能力。`,
  }
}

export default async function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params
  const courseId = resolvedParams.id
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  let isAdmin = false
  if (user) {
    const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
    isAdmin = profile?.role === 'admin' || isOwnerEmail(user.email)
  }

  const [{ data: course }, { data: workflowCandidates }] = await Promise.all([
    supabase.from('courses').select('*').eq('id', courseId).single(),
    supabase
      .from('workflows')
      .select('id, title, summary, deliverable, difficulty, cover_icon, course_ids')
      .eq('status', 'published'),
  ])

  if (!course || course.status !== 'approved') notFound()

  const relatedWorkflows = (workflowCandidates || [])
    .filter((w: any) =>
      Array.isArray(w.course_ids) && w.course_ids.map(Number).includes(Number(courseId))
    )
    .slice(0, 3)

  let groupName = '全部课程'
  let groupId = ''
  if (course.group_id) {
    const { data: group } = await supabase.from('course_groups').select('name').eq('id', course.group_id).single()
    if (group) {
      groupName = group.name
      groupId = course.group_id
    }
  }

  let canAccess = true
  let lockMessage = ''
  let advancedAccess: any = null

  if (course.access_level === 'private') {
    canAccess = isAdmin
    if (!canAccess) lockMessage = '这是内部课程，仅管理员可以学习。'
  } else if (course.access_level === 'advanced') {
    if (isAdmin) {
      canAccess = true
    } else if (!user) {
      canAccess = false
      lockMessage = '请先登录并满足解锁条件后再学习进阶课。'
    } else {
      advancedAccess = await getAdvancedAccess(user.id)
      canAccess = !!advancedAccess.allowed
      lockMessage = advancedAccess.message || '尚未解锁进阶课。'
    }
  } else if (course.access_level === 'logged_in' && !user) {
    canAccess = false
    lockMessage = '请先登录后学习本课程。'
  }

  const chapters = course.chapters || []

  return (
    <main className="page-container">
      <div style={{ marginBottom: '24px', fontSize: '14px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <Link href="/modules" style={{ color: 'var(--cyan)', textDecoration: 'none' }}>课程模块</Link>
        <span>/</span>
        {groupId ? (
          <>
            <Link href={`/modules/group/${groupId}`} style={{ color: 'var(--cyan)', textDecoration: 'none' }}>{groupName}</Link>
            <span>/</span>
          </>
        ) : null}
        <span style={{ color: 'var(--text-primary)' }}>{course.title}</span>
      </div>

      <div className="responsive-grid">
        <div>
          <div className="ui-badge"><span className="ui-badge-dot"></span>COURSE DETAILS</div>

          <h1 style={{ fontSize: '2.2rem', fontWeight: 800, marginBottom: '20px', color: 'var(--text-primary)', display: 'flex', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap' }}>
            <span style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(0,212,255,0.1)', display: 'grid', placeItems: 'center', color: 'var(--cyan)', fontSize: '24px', flexShrink: 0 }}>
              {course.icon}
            </span>
            <span style={{ flex: 1, minWidth: '200px' }}>{course.title}</span>
          </h1>

          <p style={{ fontSize: '1.05rem', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '32px' }}>
            {course.description}
          </p>

          {!canAccess && (
            <div className="ui-card" style={{ marginBottom: 28, borderColor: 'rgba(255,180,60,0.45)', background: 'rgba(255,180,60,0.06)' }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--warn)', marginBottom: 8 }}>
                {course.access_level === 'private' ? '🔒 内部课程' : '🔒 进阶课暂未解锁'}
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>{lockMessage}</p>
              {course.access_level === 'advanced' && (
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <Link href="/dashboard/advanced" style={{ padding: '8px 16px', borderRadius: 100, background: 'var(--cyan)', color: '#05070d', fontWeight: 700, textDecoration: 'none', fontSize: 13 }}>
                    查看解锁条件与进度 →
                  </Link>
                  {!user && (
                    <Link href="/login" style={{ padding: '8px 16px', borderRadius: 100, border: '1px solid var(--cyan)', color: 'var(--cyan)', textDecoration: 'none', fontSize: 13 }}>
                      去登录
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}

          {canAccess && course.access_level === 'advanced' && advancedAccess?.expires_at && (
            <div style={{ marginBottom: 24, fontSize: 12, color: 'var(--green)' }}>
              ✓ 进阶课权限有效期至：{new Date(advancedAccess.expires_at).toLocaleString('zh-CN')}
            </div>
          )}

          <div className="ui-card" style={{ marginBottom: '32px' }}>
            <h3 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '16px', color: 'var(--text-primary)' }}>课程详细介绍</h3>
            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.8, fontSize: '15px' }}>
              {course.detailed_description || '暂无详细介绍。'}
            </p>
          </div>

          <h3 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '20px', color: 'var(--text-primary)' }}>课程目录</h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {chapters.length > 0 ? (
              chapters.map((chapter: any, cIdx: number) => (
                <div key={cIdx}>
                  <h4 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--cyan)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ width: 4, height: 16, background: 'var(--cyan)', borderRadius: '2px' }}></span>
                    {chapter.chapterTitle}
                  </h4>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginLeft: '0' }}>
                    {chapter.lessons?.map((lesson: any, lIdx: number) => (
                      <div key={lIdx} className="ui-card" style={{ padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)', flexWrap: 'wrap', gap: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <span style={{ color: 'var(--cyan)', fontSize: '14px' }}>
                            {lesson.type === 'video' ? '▶' : lesson.type === 'doc' ? '📄' : '📝'}
                          </span>
                          <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>{lesson.title}</span>
                          {Number(lesson.duration_minutes) > 0 && (
                            <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>{lesson.duration_minutes} 分钟</span>
                          )}
                        </div>

                        {canAccess ? (
                          <Link
                            href={`/learn/${course.id}?c=${cIdx}&l=${lIdx}`}
                            style={{ padding: '6px 16px', borderRadius: '100px', background: 'rgba(0, 212, 255, 0.1)', color: 'var(--cyan)', border: '1px solid rgba(0, 212, 255, 0.3)', textDecoration: 'none', fontSize: '12px', fontWeight: 'bold', whiteSpace: 'nowrap', transition: '0.3s' }}
                          >
                            学习本节课程
                          </Link>
                        ) : (
                          <span style={{ padding: '6px 16px', borderRadius: '100px', background: 'rgba(255,180,60,0.08)', color: 'var(--warn)', border: '1px solid rgba(255,180,60,0.3)', fontSize: '12px', fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                            🔒 需解锁
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <p style={{ color: 'var(--text-dim)' }}>课程目录正在准备中，敬请期待...</p>
            )}
          </div>
        </div>

        <div className="sticky-sidebar">
          <div className="ui-card" style={{ marginBottom: '24px' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '16px' }}>核心大纲</h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {course.syllabus?.map((item: string, i: number) => (
                <li key={i} style={{ fontSize: '14px', color: 'var(--text-secondary)', display: 'flex', gap: '10px' }}>
                  <span style={{ color: 'var(--cyan)', fontFamily: 'Orbitron' }}>{String(i + 1).padStart(2, '0')}</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="ui-card">
            <div style={{ marginBottom: '20px' }}>
              <span style={{ fontSize: '13px', color: 'var(--text-dim)', display: 'block', marginBottom: '8px' }}>先修要求</span>
              <p style={{ fontSize: '15px', fontWeight: 600 }}>{course.prereq}</p>
            </div>
            <div>
              <span style={{ fontSize: '13px', color: 'var(--text-dim)', display: 'block', marginBottom: '8px' }}>相关技术栈</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {course.chips?.map((chip: string, i: number) => (
                  <span key={i} style={{ fontSize: '12px', padding: '4px 10px', borderRadius: '100px', background: 'rgba(0,212,255,0.05)', border: '1px solid rgba(0,212,255,0.2)', color: 'var(--cyan)' }}>
                    {chip}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {canAccess ? (
            <Link href={`/learn/${course.id}`} style={{ display: 'block', textAlign: 'center', textDecoration: 'none', width: '100%', marginTop: '24px', padding: '16px', borderRadius: '100px', background: 'linear-gradient(120deg, var(--cyan), #4ae0ff)', color: '#05070d', fontWeight: 800, fontSize: '16px', border: 'none', cursor: 'pointer', boxShadow: '0 0 30px rgba(0,212,255,0.3)' }}>
              开始学习本课程
            </Link>
          ) : (
            <Link href={course.access_level === 'advanced' ? '/dashboard/advanced' : '/login'} style={{ display: 'block', textAlign: 'center', textDecoration: 'none', width: '100%', marginTop: '24px', padding: '16px', borderRadius: '100px', background: 'transparent', border: '1px solid var(--warn)', color: 'var(--warn)', fontWeight: 700, fontSize: '15px' }}>
              {course.access_level === 'advanced' ? '查看解锁条件 →' : '去登录 →'}
            </Link>
          )}
        </div>
      </div>

      {relatedWorkflows.length > 0 && (
        <div style={{ marginTop: '80px', borderTop: '1px solid var(--border-subtle)', paddingTop: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '24px', color: 'var(--text-primary)' }}>🧭 配套实战工作流</h2>
          <div className="ui-grid-3">
            {relatedWorkflows.map((wf: any) => (
              <Link key={wf.id} href={`/workflows/${wf.id}`} style={{ textDecoration: 'none' }}>
                <div className="ui-card" style={{ padding: '24px', height: '100%', transition: 'all 0.3s' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span style={{ fontSize: 24 }}>{wf.cover_icon || '🎬'}</span>
                    <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 100, border: '1px solid rgba(0,212,255,0.3)', color: 'var(--cyan)' }}>
                      {wf.difficulty || '入门'}
                    </span>
                  </div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>{wf.title}</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '16px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {wf.summary || '组合工作流实战指南'}
                  </p>
                  <span style={{ fontSize: '12px', color: 'var(--cyan)' }}>查看完整流程 →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </main>
  )
}