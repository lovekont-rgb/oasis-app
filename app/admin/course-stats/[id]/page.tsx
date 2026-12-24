import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import { isOwnerEmail } from '@/lib/auth/constants'
import {
  computeCourseStats,
  computeSuperAdminCourseStats,
  type CourseStatItem,
  type LessonStatItem,
  type SuperAdminUserCourseDetail,
} from '@/lib/course-stats'
import CourseDetailExportClient from './CourseDetailExportClient'

export const instant = false

function formatTime(t: string | null) {
  if (!t) return '暂无'
  const d = new Date(t)
  if (isNaN(d.getTime())) return '暂无'
  return d.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false })
}

function accessLabel(level: string) {
  if (level === 'logged_in') return '普通用户课'
  if (level === 'advanced') return '进阶课'
  if (level === 'private') return '内部课'
  return '公开课'
}

function statusLabel(status: string) {
  if (status === 'approved') return '已发布'
  if (status === 'pending') return '审核中'
  if (status === 'rejected') return '已驳回'
  return '草稿'
}

export default async function AdminCourseStatDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin()
  if (!admin.ok) redirect('/login')

  const isSuperAdmin = admin.isOwner || isOwnerEmail(admin.email)
  const { id } = await params
  const courseId = Number(id)
  const supabase = await createClient()

  const { data: course } = await supabase.from('courses').select('*').eq('id', courseId).single()
  if (!course) notFound()

  const data: any = isSuperAdmin ? await computeSuperAdminCourseStats() : await computeCourseStats()
  const stat: CourseStatItem | null = data.statsMap?.[courseId] || null
  const lessonStats: LessonStatItem[] = data.lessonStatsMap?.[courseId] || []
  const userDetails: SuperAdminUserCourseDetail[] = isSuperAdmin ? data.userDetailsByCourse?.[courseId] || [] : []

  const { data: recentRaw } = await supabase
    .from('learning_progress')
    .select('id, user_id, lesson_title, created_at')
    .eq('course_id', courseId)
    .order('created_at', { ascending: false })
    .limit(50)

  const recentRecords = recentRaw || []
  const recentUserIds = Array.from(new Set(recentRecords.map((r: any) => r.user_id).filter(Boolean)))
  const userMap: Record<string, string> = {}
  if (recentUserIds.length > 0) {
    const { data: profiles } = await supabase.from('profiles').select('id, username, email').in('id', recentUserIds)
    ;(profiles || []).forEach((p: any) => { userMap[p.id] = p.username || p.email || p.id.slice(0, 8) })
  }

  const groupName = stat?.group_name || '未分组'
  const authorName = stat?.author_name || '官方'
  const courseTitle = course.title || '未命名课程'

  const recentWithName = recentRecords.map((r: any) => ({
    lesson_title: r.lesson_title || '未命名课时',
    user_name: userMap[r.user_id] || `用户_${String(r.user_id || '').slice(0, 8)}`,
    created_at: r.created_at,
  }))

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        <Link href="/admin/course-stats" style={{ color: 'var(--cyan)', textDecoration: 'none', fontSize: 14 }}>
          ← 返回课程学习统计
        </Link>
        {isSuperAdmin && (
          <CourseDetailExportClient
            courseTitle={courseTitle}
            courseMeta={{
              course_id: course.id,
              author_name: authorName,
              group_name: groupName,
              access_level: accessLabel(course.access_level || 'public'),
              status: statusLabel(course.status || 'approved'),
            }}
            stat={stat}
            lessonStats={lessonStats}
            userDetails={userDetails}
            recentRecords={recentWithName}
          />
        )}
      </div>

      <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8, color: 'var(--text-primary)' }}>
        {course.icon} {courseTitle} · 学习统计
      </h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
        作者：{authorName} · 大模块：{groupName} · 访问级别：{accessLabel(course.access_level || 'public')} · 状态：{statusLabel(course.status || 'approved')}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 16, marginBottom: 24 }}>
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

      <div className="ui-card scroll-x-smooth" style={{ padding: 0, marginBottom: 24 }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', fontWeight: 700, color: 'var(--text-primary)' }}>
          课时完成总览
        </div>
        <table style={{ width: '100%', minWidth: 520, borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: 'rgba(0,212,255,0.05)', color: 'var(--cyan)', fontSize: 13 }}>
              <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>课时标题</th>
              <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>完成人数</th>
              <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>完成率</th>
            </tr>
          </thead>
          <tbody>
            {lessonStats.map(item => (
              <tr key={item.title} style={{ borderBottom: '1px solid var(--border-subtle)', fontSize: 13 }}>
                <td style={{ padding: '12px 16px', color: 'var(--text-primary)' }}>{item.title}</td>
                <td style={{ padding: '12px 16px', color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif', whiteSpace: 'nowrap' }}>{item.doneCount}</td>
                <td style={{ padding: '12px 16px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{item.rate}%</td>
              </tr>
            ))}
            {lessonStats.length === 0 && (
              <tr>
                <td colSpan={3} style={{ padding: 30, textAlign: 'center', color: 'var(--text-dim)' }}>该课程暂无课时数据</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {isSuperAdmin && (
        <div className="ui-card" style={{ padding: 0, marginBottom: 24, borderColor: 'rgba(255,215,0,0.35)', overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', fontWeight: 700, color: '#ffd700', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span>超级管理员 · 学员学习明细</span>
            <span style={{ fontSize: 12, color: 'var(--text-dim)', fontWeight: 'normal' }}>共 {userDetails.length} 名学员 · 可点击右上角导出 Excel</span>
          </div>
          <div className="scroll-x-smooth">
            <table style={{ width: '100%', minWidth: 820, borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: 'rgba(255,215,0,0.05)', color: '#ffd700', fontSize: 13 }}>
                  <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>学员</th>
                  <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>邮箱</th>
                  <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>已完成课时</th>
                  <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>完成率</th>
                  <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>是否完课</th>
                  <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>首次学习</th>
                  <th style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>最近学习</th>
                </tr>
              </thead>
              <tbody>
                {userDetails.map(u => (
                  <tr key={u.user_id} style={{ borderBottom: '1px solid var(--border-subtle)', fontSize: 13 }}>
                    <td style={{ padding: '12px 16px', color: 'var(--text-primary)', fontWeight: 600, whiteSpace: 'nowrap' }}>{u.name}</td>
                    <td style={{ padding: '12px 16px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{u.email || '—'}</td>
                    <td style={{ padding: '12px 16px', color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif', whiteSpace: 'nowrap' }}>{u.done_lessons} / {u.total_lessons}</td>
                    <td style={{ padding: '12px 16px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{u.progress_rate}%</td>
                    <td style={{ padding: '12px 16px', color: u.completed ? 'var(--green)' : 'var(--text-dim)', fontWeight: u.completed ? 700 : 'normal', whiteSpace: 'nowrap' }}>{u.completed ? '已完课' : '学习中'}</td>
                    <td style={{ padding: '12px 16px', color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>{formatTime(u.first_learned_at)}</td>
                    <td style={{ padding: '12px 16px', color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>{formatTime(u.last_learned_at)}</td>
                  </tr>
                ))}
                {userDetails.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ padding: 30, textAlign: 'center', color: 'var(--text-dim)' }}>暂无学员学习明细</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="ui-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', fontWeight: 700, color: 'var(--text-primary)' }}>
          最近学习记录（最多显示 50 条）
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {recentWithName.map((r, idx) => (
            <div key={idx} style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', fontSize: 13 }}>
              <span style={{ color: 'var(--cyan)' }}>{r.lesson_title}</span>
              <span style={{ color: 'var(--text-dim)' }}>{r.user_name} · {formatTime(r.created_at)}</span>
            </div>
          ))}
          {recentWithName.length === 0 && (
            <div style={{ padding: 30, textAlign: 'center', color: 'var(--text-dim)', fontSize: 13 }}>暂无学习记录</div>
          )}
        </div>
      </div>
    </div>
  )
}