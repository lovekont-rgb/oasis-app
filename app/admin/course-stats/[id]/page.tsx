import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import { countLessons } from '@/lib/course-stats'

export const instant = false

function formatTime(t: string | null) {
  if (!t) return '暂无'
  const d = new Date(t)
  if (isNaN(d.getTime())) return '暂无'
  return d.toLocaleString()
}

export default async function AdminCourseStatDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const admin = await requireAdmin()
  if (!admin.ok) redirect('/login')

  const isSuperAdmin = admin.email === 'sj2282@sina.com'
  const { id } = await params
  const courseId = Number(id)
  const supabase = await createClient()

  const { data: course } = await supabase.from('courses').select('*').eq('id', courseId).single()
  if (!course) notFound()

  let groupName = '未分组'
  if (course.group_id) {
    const { data: g } = await supabase.from('course_groups').select('name').eq('id', course.group_id).single()
    if (g) groupName = g.name
  }

  let authorName = '官方'
  if (course.author_id) {
    const { data: p } = await supabase.from('profiles').select('username, email').eq('id', course.author_id).single()
    authorName = p?.username || p?.email || '未知用户'
  }

  // 拉取该课程全部学习记录
  const { data: progress } = await supabase
    .from('learning_progress')
    .select('id, user_id, lesson_title, created_at')
    .eq('course_id', courseId)
    .order('created_at', { ascending: false })

  const records = progress || []
  const totalLessons = countLessons(course.chapters || [])

  const userLessons = new Map<string, { count: number; lastTime: string | null }>()
  for (const r of records) {
    if (!r.user_id) continue
    const prev = userLessons.get(r.user_id)
    const nextCount = (prev?.count || 0) + (r.lesson_title ? 1 : 0)
    const nextTime = !prev?.lastTime || (r.created_at && r.created_at > prev.lastTime) ? r.created_at : prev?.lastTime || null
    userLessons.set(r.user_id, { count: nextCount, lastTime: nextTime })
  }

  let completedUsers = 0
  userLessons.forEach(v => {
    if (totalLessons > 0 && v.count >= totalLessons) completedUsers += 1
  })

  // 每个课时的完成人数
  const lessonCountMap = new Map<string, number>()
  for (const r of records) {
    if (!r.lesson_title) continue
    lessonCountMap.set(r.lesson_title, (lessonCountMap.get(r.lesson_title) || 0) + 1)
  }

  const allLessonTitles: string[] = []
  ;(course.chapters || []).forEach((ch: any) => {
    ;(ch.lessons || []).forEach((l: any) => {
      if (l.title && !allLessonTitles.includes(l.title)) allLessonTitles.push(l.title)
    })
  })

  // 超级管理员：查用户明细
  let userDetailList: { user_id: string; name: string; done: number; lastTime: string | null; completed: boolean }[] = []
  if (isSuperAdmin && userLessons.size > 0) {
    const ids = Array.from(userLessons.keys())
    const { data: profiles } = await supabase.from('profiles').select('id, username, email').in('id', ids)
    const pMap = new Map((profiles || []).map((p: any) => [p.id, p]))
    userDetailList = ids.map(uid => {
      const info = userLessons.get(uid)!
      const p = pMap.get(uid)
      return {
        user_id: uid,
        name: p?.username || p?.email || uid.slice(0, 8),
        done: info.count,
        lastTime: info.lastTime,
        completed: totalLessons > 0 && info.count >= totalLessons,
      }
    }).sort((a, b) => b.done - a.done)
  }

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <Link href="/admin/course-stats" style={{ color: 'var(--cyan)', textDecoration: 'none', fontSize: 14 }}>
          ← 返回课程学习统计
        </Link>
      </div>

      <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8, color: 'var(--text-primary)' }}>
        {course.icon} {course.title} · 学习统计
      </h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
        作者：{authorName} · 大模块：{groupName} · 访问级别：{course.access_level || 'public'}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16, marginBottom: 24 }}>
        <div className="ui-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>总课时</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{totalLessons}</div>
        </div>
        <div className="ui-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>学习人数</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{userLessons.size}</div>
        </div>
        <div className="ui-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>打卡次数</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{records.length}</div>
        </div>
        <div className="ui-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>完课人数</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--green)', fontFamily: 'Orbitron, sans-serif' }}>{completedUsers}</div>
        </div>
      </div>

      {/* 课时完成人数总览 */}
      <div className="ui-card" style={{ padding: 0, overflow: 'hidden', marginBottom: 24 }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', fontWeight: 700, color: 'var(--text-primary)' }}>
          课时完成总览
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
            {allLessonTitles.map(title => {
              const done = lessonCountMap.get(title) || 0
              const rate = userLessons.size > 0 ? Math.round((done / userLessons.size) * 100) : 0
              return (
                <tr key={title} style={{ borderBottom: '1px solid var(--border-subtle)', fontSize: 13 }}>
                  <td style={{ padding: '12px 16px', color: 'var(--text-primary)' }}>{title}</td>
                  <td style={{ padding: '12px 16px', color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{done}</td>
                  <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>{rate}%</td>
                </tr>
              )
            })}
            {allLessonTitles.length === 0 && (
              <tr>
                <td colSpan={3} style={{ padding: 30, textAlign: 'center', color: 'var(--text-dim)' }}>该课程暂无课时数据</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* 超管详细统计预留 */}
      {isSuperAdmin && (
        <div className="ui-card" style={{ padding: 0, overflow: 'hidden', marginBottom: 24, borderColor: 'rgba(255,215,0,0.35)' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', fontWeight: 700, color: '#ffd700', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>超级管理员 · 用户学习明细（预留扩展）</span>
            <span style={{ fontSize: 12, color: 'var(--text-dim)', fontWeight: 'normal' }}>
              未来可在此接入图表 / CSV 导出 / 单用户轨迹
            </span>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: 'rgba(255,215,0,0.05)', color: '#ffd700', fontSize: 13 }}>
                <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)' }}>用户</th>
                <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)' }}>已完成课时</th>
                <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)' }}>是否完课</th>
                <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)' }}>最近学习时间</th>
              </tr>
            </thead>
            <tbody>
              {userDetailList.map(u => (
                <tr key={u.user_id} style={{ borderBottom: '1px solid var(--border-subtle)', fontSize: 13 }}>
                  <td style={{ padding: '12px 16px', color: 'var(--text-primary)' }}>{u.name}</td>
                  <td style={{ padding: '12px 16px', color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>
                    {u.done} / {totalLessons}
                  </td>
                  <td style={{ padding: '12px 16px', color: u.completed ? 'var(--green)' : 'var(--text-dim)' }}>
                    {u.completed ? '已完课' : '学习中'}
                  </td>
                  <td style={{ padding: '12px 16px', color: 'var(--text-dim)' }}>{formatTime(u.lastTime)}</td>
                </tr>
              ))}
              {userDetailList.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ padding: 30, textAlign: 'center', color: 'var(--text-dim)' }}>暂无用户学习明细</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 最近学习记录 */}
      <div className="ui-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', fontWeight: 700, color: 'var(--text-primary)' }}>
          最近学习记录（最多显示 50 条）
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {records.slice(0, 50).map(r => (
            <div key={r.id} style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', fontSize: 13 }}>
              <span style={{ color: 'var(--cyan)' }}>{r.lesson_title}</span>
              <span style={{ color: 'var(--text-dim)' }}>
                用户 {r.user_id?.slice(0, 8)}… · {formatTime(r.created_at)}
              </span>
            </div>
          ))}
          {records.length === 0 && (
            <div style={{ padding: 30, textAlign: 'center', color: 'var(--text-dim)', fontSize: 13 }}>
              暂无学习记录
            </div>
          )}
        </div>
      </div>
    </div>
  )
}