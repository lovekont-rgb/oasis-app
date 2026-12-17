import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'

export const instant = false

export default async function AdminDashboard() {
  const supabase = await createClient()

  const [
    { count: courseCount },
    { count: toolCount },
    { count: promptCount },
    { count: pendingPortfolioCount },
    { count: pendingQuestionCount },
    { count: pendingReplyCount },
    { count: pendingCourseCount },
    { count: pendingRevisionCount },
    { count: checkinCount },
  ] = await Promise.all([
    supabase.from('courses').select('*', { count: 'exact', head: true }).eq('status', 'approved'),
    supabase.from('tools').select('*', { count: 'exact', head: true }),
    supabase.from('prompts').select('*', { count: 'exact', head: true }),
    supabase.from('portfolios').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('community_questions').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('community_question_replies').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('courses').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('course_revisions').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('learning_progress').select('*', { count: 'exact', head: true }),
  ])

  const pendingTotal =
    (pendingPortfolioCount || 0) +
    (pendingQuestionCount || 0) +
    (pendingReplyCount || 0) +
    (pendingCourseCount || 0) +
    (pendingRevisionCount || 0)

  return (
    <div>
      <h1 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '24px', color: 'var(--text-primary)' }}>
        欢迎回来，管理员
      </h1>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '40px' }}>
        这里是 OASIS 的核心控制台。你可以在这里管理网站的所有动态内容。
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '24px' }}>
        <div className="ui-card" style={{ padding: '24px' }}>
          <h3 style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '8px' }}>已上架课程</h3>
          <p style={{ fontSize: '32px', fontWeight: 800, color: 'var(--cyan)' }}>{courseCount || 0}</p>
        </div>
        <div className="ui-card" style={{ padding: '24px' }}>
          <h3 style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '8px' }}>提示词模板</h3>
          <p style={{ fontSize: '32px', fontWeight: 800, color: 'var(--cyan)' }}>{promptCount || 0}</p>
        </div>
        <div className="ui-card" style={{ padding: '24px' }}>
          <h3 style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '8px' }}>收录 AI 工具</h3>
          <p style={{ fontSize: '32px', fontWeight: 800, color: 'var(--cyan)' }}>{toolCount || 0}</p>
        </div>

        <Link href="/admin/course-stats" style={{ textDecoration: 'none' }}>
          <div className="ui-card" style={{ padding: '24px', cursor: 'pointer' }}>
            <h3 style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '8px' }}>课程学习统计</h3>
            <p style={{ fontSize: '32px', fontWeight: 800, color: 'var(--cyan)' }}>{checkinCount || 0}</p>
            <p style={{ fontSize: '12px', color: 'var(--text-dim)', marginTop: '8px' }}>
              累计打卡次数 · 点击查看课程统计 →
            </p>
          </div>
        </Link>

        <Link href="/admin/review" style={{ textDecoration: 'none' }}>
          <div className="ui-card" style={{ padding: '24px', cursor: 'pointer', borderColor: pendingTotal > 0 ? 'var(--warn)' : undefined }}>
            <h3 style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '8px' }}>当前待审核</h3>
            <p style={{ fontSize: '32px', fontWeight: 800, color: pendingTotal > 0 ? 'var(--warn)' : 'var(--cyan)' }}>{pendingTotal}</p>
            <p style={{ fontSize: '12px', color: 'var(--text-dim)', marginTop: '8px' }}>
              作品 {pendingPortfolioCount || 0} · 提问 {pendingQuestionCount || 0} · 回复 {pendingReplyCount || 0} · 课程 {(pendingCourseCount || 0) + (pendingRevisionCount || 0)}
            </p>
          </div>
        </Link>
      </div>
    </div>
  )
}