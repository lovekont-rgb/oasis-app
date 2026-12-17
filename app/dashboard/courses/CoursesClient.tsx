'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from '@/app/components/Toast'
import { submitUserCourse, deleteUserCourse, deleteUserRevision } from './actions'
import type { CourseStatItem } from '@/lib/course-stats'

export default function CoursesClient({
  initialCourses,
  initialRevisions,
  statsMap = {},
}: {
  initialCourses: any[]
  initialRevisions: any[]
  statsMap?: Record<number, CourseStatItem>
}) {
  const router = useRouter()

  const getRevision = (courseId: number) =>
    initialRevisions.find(r => r.course_id === courseId)

  const handleSubmit = async (courseId: number, revisionId?: number) => {
    const res = await submitUserCourse(courseId, revisionId)
    if (res.success) { toast.success('已提交审核'); router.refresh() }
    else toast.error(res.error || '提交失败')
  }

  const handleDeleteCourse = async (id: number) => {
    if (!confirm('确定删除这个课程草稿吗？')) return
    const res = await deleteUserCourse(id)
    if (res.success) { toast.success('已删除'); router.refresh() }
    else toast.error(res.error || '删除失败')
  }

  const handleDeleteRevision = async (id: number) => {
    if (!confirm('确定删除这个修改草稿吗？')) return
    const res = await deleteUserRevision(id)
    if (res.success) { toast.success('已删除'); router.refresh() }
    else toast.error(res.error || '删除失败')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {initialCourses.length === 0 && (
        <div className="ui-card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-dim)' }}>还没有上传课程，点击右上角新建。</div>
      )}

      {initialCourses.map(course => {
        const rev = getRevision(course.id)
        const revPending = rev?.status === 'pending'
        const stat = statsMap[course.id]
        const isPublished = course.status === 'approved'

        const statusText = course.status === 'approved'
          ? (revPending ? '修改待审核' : rev ? `修改${rev.status === 'rejected' ? '被驳回' : '草稿'}` : '已发布')
          : course.status === 'pending' ? '审核中'
          : course.status === 'rejected' ? '已驳回' : '草稿'
        const statusColor = course.status === 'approved' && !revPending ? 'var(--green)' : course.status === 'rejected' || rev?.status === 'rejected' ? '#ff4444' : 'var(--warn)'

        return (
          <div key={course.id} className="ui-card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 240 }}>
                <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>
                  {course.icon} {course.title}
                </h3>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  状态：<span style={{ color: statusColor, fontWeight: 700 }}>{statusText}</span>
                  {' · '}访问级别：{course.access_level === 'logged_in' ? '普通用户课' : '公开课'}
                </p>
                {course.status === 'rejected' && course.reject_reason && (
                  <p style={{ fontSize: 12, color: '#ff4444', marginTop: 8 }}>驳回理由：{course.reject_reason}</p>
                )}
                {rev?.status === 'rejected' && rev.reject_reason && (
                  <p style={{ fontSize: 12, color: '#ff4444', marginTop: 8 }}>修改驳回理由：{rev.reject_reason}</p>
                )}

                {/* 已发布课程：展示汇总统计 */}
                {isPublished && stat && (
                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 12,
                      borderTop: '1px solid var(--border-subtle)',
                      display: 'flex',
                      gap: 16,
                      flexWrap: 'wrap',
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span>学习人数 <b style={{ color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{stat.learner_count}</b></span>
                    <span>打卡次数 <b style={{ color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{stat.checkin_count}</b></span>
                    <span>完课人数 <b style={{ color: 'var(--green)', fontFamily: 'Orbitron, sans-serif' }}>{stat.completed_count}</b></span>
                    <span>平均进度 <b style={{ color: 'var(--text-primary)', fontFamily: 'Orbitron, sans-serif' }}>{stat.avg_progress}%</b></span>
                  </div>
                )}
                {!isPublished && (
                  <p style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 10 }}>
                    发布后这里会显示：学习人数 / 打卡次数 / 完课人数 / 平均进度。
                  </p>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                {isPublished && (
                  <Link href={`/dashboard/courses/${course.id}/stats`} style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid var(--green)', color: 'var(--green)', textDecoration: 'none', fontSize: 12, fontWeight: 700 }}>
                    查看统计
                  </Link>
                )}
                {!revPending && course.status !== 'pending' && (
                  <Link href={`/dashboard/courses/${course.id}/edit`} style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid var(--cyan)', color: 'var(--cyan)', textDecoration: 'none', fontSize: 12 }}>编辑</Link>
                )}
                <Link href={`/dashboard/courses/${course.id}/preview`} style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)', textDecoration: 'none', fontSize: 12 }}>预览</Link>
                {(course.status === 'draft' || course.status === 'rejected') && !rev && (
                  <button onClick={() => handleSubmit(course.id)} style={{ padding: '6px 12px', borderRadius: 8, border: 'none', background: 'var(--cyan)', color: '#05070d', fontSize: 12, cursor: 'pointer' }}>提交审核</button>
                )}
                {rev && !revPending && (
                  <button onClick={() => handleSubmit(course.id, rev.id)} style={{ padding: '6px 12px', borderRadius: 8, border: 'none', background: 'var(--cyan)', color: '#05070d', fontSize: 12, cursor: 'pointer' }}>提交修改审核</button>
                )}
                {(course.status === 'draft' || course.status === 'rejected') && !rev && (
                  <button onClick={() => handleDeleteCourse(course.id)} style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #ff4444', color: '#ff4444', background: 'transparent', fontSize: 12, cursor: 'pointer' }}>删除</button>
                )}
                {rev && (rev.status === 'draft' || rev.status === 'rejected') && (
                  <button onClick={() => handleDeleteRevision(rev.id)} style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #ff4444', color: '#ff4444', background: 'transparent', fontSize: 12, cursor: 'pointer' }}>删除修改</button>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}