import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { deleteProgressAction } from './actions'

export const instant = false

export default async function AdminProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string }>
}) {
  const sp = await searchParams
  const courseIdFilter = sp.courseId ? Number(sp.courseId) : null
  const supabase = await createClient()

  // 分页拿最近记录（避免 Supabase 1000 条限制）
  const pageSize = 500
  let query = supabase
    .from('learning_progress')
    .select('id, user_id, course_id, lesson_title, created_at')
    .order('created_at', { ascending: false })
    .limit(pageSize)

  if (courseIdFilter) {
    query = query.eq('course_id', courseIdFilter)
  }

  const { data: progressRaw } = await query
  const progress = progressRaw || []

  // 关联课程名
  const courseIds = Array.from(new Set(progress.map((r: any) => r.course_id).filter(Boolean)))
  const courseMap: Record<number, string> = {}
  if (courseIds.length > 0) {
    const { data: courses } = await supabase.from('courses').select('id, title').in('id', courseIds)
    ;(courses || []).forEach((c: any) => {
      courseMap[c.id] = c.title
    })
  }

  // 关联用户名
  const userIds = Array.from(new Set(progress.map((r: any) => r.user_id).filter(Boolean)))
  const userMap: Record<string, string> = {}
  if (userIds.length > 0) {
    const { data: profiles } = await supabase.from('profiles').select('id, username, email').in('id', userIds)
    ;(profiles || []).forEach((p: any) => {
      userMap[p.id] = p.username || p.email || p.id.slice(0, 8)
    })
  }

  // 查所有已发布课程，供顶部筛选
  const { data: allCourses } = await supabase
    .from('courses')
    .select('id, title')
    .eq('status', 'approved')
    .order('id', { ascending: false })

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '8px', color: 'var(--text-primary)' }}>
            学习进度看板
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
            查看学员的真实打卡明细（已关联登录账号）。聚合统计请去
            <Link href="/admin/course-stats" style={{ color: 'var(--cyan)', marginLeft: 4 }}>
              课程学习统计 →
            </Link>
          </p>
        </div>

        <Link
          href="/admin/progress"
          style={{
            padding: '8px 16px',
            borderRadius: 8,
            border: '1px solid var(--border-subtle)',
            color: courseIdFilter ? 'var(--cyan)' : 'var(--text-dim)',
            textDecoration: 'none',
            fontSize: 13,
          }}
        >
          查看全部课程
        </Link>
      </div>

      {allCourses && allCourses.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
          {allCourses.slice(0, 10).map((c: any) => (
            <Link
              key={c.id}
              href={`/admin/progress?courseId=${c.id}`}
              style={{
                padding: '4px 12px',
                borderRadius: 100,
                fontSize: 12,
                textDecoration: 'none',
                border: '1px solid',
                borderColor: courseIdFilter === c.id ? 'var(--cyan)' : 'var(--border-subtle)',
                color: courseIdFilter === c.id ? 'var(--cyan)' : 'var(--text-secondary)',
                background: courseIdFilter === c.id ? 'rgba(0,212,255,0.08)' : 'transparent',
              }}
            >
              {c.title}
            </Link>
          ))}
        </div>
      )}

      <div className="ui-card" style={{ padding: 0, overflowX: 'auto' }}>
        <table style={{ width: '100%', minWidth: 760, borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: 'rgba(0,212,255,0.05)', color: 'var(--cyan)', fontSize: '13px' }}>
              <th style={{ padding: '16px', borderBottom: '1px solid var(--border-subtle)' }}>学员</th>
              <th style={{ padding: '16px', borderBottom: '1px solid var(--border-subtle)' }}>学习课程</th>
              <th style={{ padding: '16px', borderBottom: '1px solid var(--border-subtle)' }}>完成课时</th>
              <th style={{ padding: '16px', borderBottom: '1px solid var(--border-subtle)' }}>完成时间</th>
              <th style={{ padding: '16px', borderBottom: '1px solid var(--border-subtle)', textAlign: 'right' }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {progress.map((record: any) => (
              <tr key={record.id} style={{ borderBottom: '1px solid var(--border-subtle)', fontSize: '14px' }}>
                <td style={{ padding: '16px', color: 'var(--text-primary)' }}>
                  {userMap[record.user_id] || record.user_id}
                </td>
                <td style={{ padding: '16px', fontWeight: 'bold', color: 'var(--text-primary)' }}>
                  {courseMap[record.course_id] || '未知课程'}
                </td>
                <td style={{ padding: '16px', color: 'var(--cyan)' }}>{record.lesson_title}</td>
                <td style={{ padding: '16px', color: 'var(--text-secondary)' }}>
                  {new Date(record.created_at).toLocaleString()}
                </td>
                <td style={{ padding: '16px', textAlign: 'right' }}>
                  <form action={deleteProgressAction}>
                    <input type="hidden" name="id" value={record.id} />
                    <button type="submit" style={{ background: 'transparent', border: '1px solid #ff4444', color: '#ff4444', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                      重置
                    </button>
                  </form>
                </td>
              </tr>
            ))}
            {progress.length === 0 && (
              <tr>
                <td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-dim)' }}>
                  暂无学习记录。
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}