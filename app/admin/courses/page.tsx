import { createClient } from '@/lib/supabase/server'
import { computeCourseStats } from '@/lib/course-stats'
import CoursesClient from './CoursesClient'

export const instant = false

export default async function AdminCoursesPage() {
  const supabase = await createClient()

  const [{ data: courses }, { data: groups }, statsRes] = await Promise.all([
    supabase.from('courses').select('*').order('id', { ascending: false }),
    supabase.from('course_groups').select('*').order('sort_order'),
    computeCourseStats(),
  ])

  const authorIds = Array.from(new Set((courses || []).map((c: any) => c.author_id).filter(Boolean)))
  let authorMap: Record<string, string> = {}
  if (authorIds.length > 0) {
    const { data: profiles } = await supabase.from('profiles').select('id, username, email').in('id', authorIds)
    authorMap = Object.fromEntries((profiles || []).map((p: any) => [p.id, p.username || p.email || '未知用户']))
  }

  const list = (courses || []).map((c: any) => ({
    ...c,
    author_name: c.author_id ? (authorMap[c.author_id] || '未知用户') : '官方',
  }))

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, marginBottom: 32, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '8px', color: 'var(--text-primary)' }}>
            课程与资源管理
          </h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            发布官方课程，也管理用户上传并通过审核的课程。
          </p>
        </div>
      </div>

      <CoursesClient
        initialCourses={list}
        groups={groups || []}
        statsMap={statsRes.statsMap}
      />
    </div>
  )
}