import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { computeAuthorCourseStats } from '@/lib/course-stats'

export const instant = false

function formatTime(t: string | null) {
  if (!t) return '暂无'
  const d = new Date(t)
  if (isNaN(d.getTime())) return '暂无'
  return d.toLocaleString()
}

export default async function MyCourseStatsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const courseId = Number(id)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: course } = await supabase
    .from('courses')
    .select('*')
    .eq('id', courseId)
    .eq('author_id', user.id)
    .single()

  if (!course) notFound()

  const { statsMap, lessonStatsMap } = await computeAuthorCourseStats(user.id)
  const stat = statsMap[courseId]
  const lessonStats = lessonStatsMap[courseId] || []
  const isPublished = course.status === 'approved'

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <Link href="/dashboard/courses" style={{ color: 'var(--cyan)', textDecoration: 'none', fontSize: 14 }}>
          ← 返回我的课程
        </Link>
      </div>

      <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8, color: 'var(--text-primary)' }}>
        {course.icon} {course.title} · 学习统计
      </h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
        这里只展示汇总数据，不展示具体学员名字。{!isPublished && '课程发布后才会开始统计学员学习数据。'}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16, marginBottom: 24 }}>
        <div className="ui-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>总课时</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{stat?.total_lessons || 0}</div>
        </div>
        <div className="ui-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>学习人数</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{stat?.learner_count || 0}</div>
        </div>
        <div className="ui-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>打卡次数</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{stat?.checkin_count || 0}</div>
        </div>
        <div className="ui-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>完课人数</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--green)', fontFamily: 'Orbitron, sans-serif' }}>{stat?.completed_count || 0}</div>
        </div>
        <div className="ui-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>平均进度</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{stat?.avg_progress || 0}%</div>
        </div>
      </div>

      <div className="ui-card" style={{ padding: 0, overflow: 'hidden', marginBottom: 24 }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', fontWeight: 700, color: 'var(--text-primary)' }}>
          每节课完成率
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: 'rgba(0,212,255,0.05)', color: 'var(--cyan)', fontSize: 13 }}>
              <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)' }}>课时标题</th>
              <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)' }}>完成人数</th>
              <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)' }}>完成率</th>
            </tr>
          </thead>
          <tbody>
            {lessonStats.map((item) => (
              <tr key={item.title} style={{ borderBottom: '1px solid var(--border-subtle)', fontSize: 13 }}>
                <td style={{ padding: '12px 16px', color: 'var(--text-primary)' }}>{item.title}</td>
                <td style={{ padding: '12px 16px', color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{item.doneCount}</td>
                <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>{item.rate}%</td>
              </tr>
            ))}
            {lessonStats.length === 0 && (
              <tr>
                <td colSpan={3} style={{ padding: 30, textAlign: 'center', color: 'var(--text-dim)' }}>
                  该课程暂无课时学习数据。
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="ui-card" style={{ padding: 16, fontSize: 12, color: 'var(--text-dim)' }}>
        最近学习时间：{formatTime(stat?.last_learned_at || null)}
      </div>
    </div>
  )
}