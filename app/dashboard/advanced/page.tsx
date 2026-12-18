import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getAdvancedAccess } from '@/lib/advanced-access'

export const instant = false

function formatTime(t?: string | null) {
  if (!t) return '—'
  const d = new Date(t)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleString('zh-CN', { hour12: false })
}

export default async function DashboardAdvancedPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const access = await getAdvancedAccess(user.id)
  const c = access.conditions || {}

  const portfolio60 = Number(c.portfolio_60d || 0)
  const completedCourses = Number(c.completed_courses || 0)
  const studyMinutes = Number(c.study_minutes || 0)
  const projectCount = Number(c.project_count || 0)
  const uploadedCourses = Number(c.uploaded_courses || 0)

  const items = [
    {
      title: '发布作品并展示满 60 天',
      current: portfolio60 >= 1 ? '已满足' : `已满60天作品：${portfolio60} 份（需要 1 份）`,
      done: portfolio60 >= 1,
    },
    {
      title: '学完 5 门普通课程',
      current: `${completedCourses} / 5 门`,
      done: completedCourses >= 5,
    },
    {
      title: '累计学习满 20 小时',
      current: `${studyMinutes} 分钟 / 1200 分钟（${(studyMinutes / 60).toFixed(1)} 小时）`,
      done: studyMinutes >= 1200,
    },
    {
      title: '参加项目实战 2 次',
      current: `${projectCount} / 2 次（项目实战记录功能完善后自动统计）`,
      done: projectCount >= 2,
    },
    {
      title: '上传自制课程发布成功 1 门',
      current: `${uploadedCourses} / 1 门`,
      done: uploadedCourses >= 1,
    },
  ]

  const statusText =
    access.status === 'active'
      ? '已解锁'
      : access.status === 'expired'
        ? '已过期锁定'
        : access.status === 'revoked'
          ? '已被管理员撤销'
          : '未解锁'

  const statusColor =
    access.status === 'active'
      ? 'var(--green)'
      : access.status === 'revoked'
        ? '#ff4444'
        : 'var(--warn)'

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)' }}>进阶课权限</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 8 }}>
            满足任意一条即可解锁进阶课，有效期 1 年；自己上传的课程不计入「5 门课 / 20 小时」。
          </p>
        </div>
        <Link href="/modules" style={{ fontSize: 13, color: 'var(--cyan)', textDecoration: 'none' }}>
          去课程模块看看 →
        </Link>
      </div>

      <div className="ui-card" style={{ padding: 24, marginBottom: 24, borderColor: access.allowed ? 'rgba(60,220,140,0.4)' : 'rgba(255,180,60,0.4)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>当前状态</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: statusColor }}>{statusText}</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8 }}>{access.message}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>解锁时间</div>
            <div style={{ fontSize: 14, color: 'var(--text-primary)', fontWeight: 600 }}>{formatTime(access.unlocked_at)}</div>
            <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 8 }}>到期时间</div>
            <div style={{ fontSize: 14, color: access.allowed ? 'var(--green)' : 'var(--warn)', fontWeight: 600 }}>{formatTime(access.expires_at)}</div>
          </div>
        </div>
      </div>

      <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 16 }}>解锁条件进度</h2>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16, marginBottom: 24 }}>
        {items.map(item => (
          <div key={item.title} className="ui-card" style={{ padding: 20, borderColor: item.done ? 'rgba(60,220,140,0.4)' : undefined }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{item.title}</span>
              <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 100, border: '1px solid', borderColor: item.done ? 'var(--green)' : 'var(--border-subtle)', color: item.done ? 'var(--green)' : 'var(--text-dim)', whiteSpace: 'nowrap' }}>
                {item.done ? '已满足' : '未满足'}
              </span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{item.current}</div>
          </div>
        ))}
      </div>

      <div className="ui-card" style={{ padding: 20, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
        <div>说明：</div>
        <div>1. 有效期 1 年，到期前 3 天会通过站内通知提醒；到期时系统自动复核，仍满足任意一条则自动续期 1 年，不满足则重新锁定。</div>
        <div>2. 管理员也可以手动为你开通或调整到期时间。</div>
        <div>3. 项目实战参与记录功能后续接入后会自动统计，目前该项按 0 显示。</div>
      </div>
    </div>
  )
}