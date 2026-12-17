import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/auth/require-admin'
import { computeCourseStats } from '@/lib/course-stats'
import CourseStatsClient from './CourseStatsClient'

export const instant = false

export default async function AdminCourseStatsPage() {
  const admin = await requireAdmin()
  if (!admin.ok) redirect('/login')

  const isSuperAdmin = admin.email === 'sj2282@sina.com'
  const { stats, summary } = await computeCourseStats()

  return (
    <div>
      <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8, color: 'var(--text-primary)' }}>
        课程学习统计
      </h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
        查看所有已发布课程的学习人数、打卡次数、完课人数和最近学习时间。
        {isSuperAdmin && (
          <span style={{ color: '#ffd700', marginLeft: 8, fontWeight: 600 }}>
            当前为超级管理员视角，已开启全部课程详细统计入口。
          </span>
        )}
      </p>

      <CourseStatsClient stats={stats} summary={summary} isSuperAdmin={isSuperAdmin} />
    </div>
  )
}