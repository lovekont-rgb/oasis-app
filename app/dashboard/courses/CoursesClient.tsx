'use client'

import { useState } from 'react'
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
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({})

  const getRevision = (courseId: number) =>
    initialRevisions.find(r => r.course_id === courseId)

  const toggleExpand = (id: number) => {
    setExpandedIds(prev => ({ ...prev, [id]: !prev[id] }))
  }

  const allExpanded =
    initialCourses.length > 0 && initialCourses.every(c => !!expandedIds[c.id])

  const toggleAll = () => {
    if (allExpanded) {
      setExpandedIds({})
    } else {
      const next: Record<number, boolean> = {}
      initialCourses.forEach(c => {
        next[c.id] = true
      })
      setExpandedIds(next)
    }
  }

  const handleSubmit = async (courseId: number, revisionId?: number) => {
    const res = await submitUserCourse(courseId, revisionId)
    if (res.success) {
      toast.success('已提交审核')
      router.refresh()
    } else {
      toast.error(res.error || '提交失败')
    }
  }

  const handleDeleteCourse = async (id: number) => {
    if (!confirm('确定删除这个课程草稿吗？')) return
    const res = await deleteUserCourse(id)
    if (res.success) {
      toast.success('已删除')
      router.refresh()
    } else {
      toast.error(res.error || '删除失败')
    }
  }

  const handleDeleteRevision = async (id: number) => {
    if (!confirm('确定删除这个修改草稿吗？')) return
    const res = await deleteUserRevision(id)
    if (res.success) {
      toast.success('已删除')
      router.refresh()
    } else {
      toast.error(res.error || '删除失败')
    }
  }

  const formatTime = (t?: string) => {
    if (!t) return '—'
    const d = new Date(t)
    if (isNaN(d.getTime())) return '—'
    return d.toLocaleDateString()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {initialCourses.length === 0 && (
        <div className="ui-card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-dim)' }}>
          还没有上传课程，点击右上角新建。
        </div>
      )}

      {initialCourses.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 4 }}>
          <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>
            共 {initialCourses.length} 门课程，点击课程行可展开/收起详情。
          </span>
          <button
            type="button"
            onClick={toggleAll}
            style={{
              padding: '4px 12px',
              borderRadius: 100,
              border: '1px solid var(--border-subtle)',
              background: 'transparent',
              color: 'var(--cyan)',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            {allExpanded ? '全部收起 ▲' : '全部展开 ▼'}
          </button>
        </div>
      )}

      {initialCourses.map(course => {
        const rev = getRevision(course.id)
        const revPending = rev?.status === 'pending'
        const stat = statsMap[course.id]
        const isPublished = course.status === 'approved'
        const expanded = !!expandedIds[course.id]

        const statusText = course.status === 'approved'
          ? (revPending ? '修改待审核' : rev ? `修改${rev.status === 'rejected' ? '被驳回' : '草稿'}` : '已发布')
          : course.status === 'pending' ? '审核中'
          : course.status === 'rejected' ? '已驳回' : '草稿'

        const statusColor =
          course.status === 'approved' && !revPending
            ? 'var(--green)'
            : course.status === 'rejected' || rev?.status === 'rejected'
              ? '#ff4444'
              : 'var(--warn)'

        return (
          <div
            key={course.id}
            className="ui-card"
            style={{ padding: 0, overflow: 'hidden', transition: 'all 0.2s' }}
          >
            {/* 折叠头部：点击展开/收起 */}
            <div
              onClick={() => toggleExpand(course.id)}
              style={{
                padding: '16px 20px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
                cursor: 'pointer',
                background: expanded ? 'rgba(0,212,255,0.03)' : 'transparent',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', flex: 1, minWidth: 200 }}>
                <span style={{ fontSize: 20 }}>{course.icon || '📚'}</span>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  {course.title}
                </h3>
                <span
                  style={{
                    fontSize: 11,
                    padding: '2px 8px',
                    borderRadius: 100,
                    border: `1px solid ${statusColor}`,
                    color: statusColor,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {statusText}
                </span>

                {isPublished && stat && (
                  <span style={{ fontSize: 12, color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>
                    学习 <b style={{ color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{stat.learner_count}</b>
                    {' · '}
                    完课 <b style={{ color: 'var(--green)', fontFamily: 'Orbitron, sans-serif' }}>{stat.completed_count}</b>
                  </span>
                )}

                {(course.status === 'rejected' || rev?.status === 'rejected') && (
                  <span style={{ fontSize: 11, color: '#ff4444' }}>
                    有驳回原因，展开查看
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--cyan)', whiteSpace: 'nowrap' }}>
                  {expanded ? '收起 ▲' : '展开 ▼'}
                </span>
              </div>
            </div>

            {/* 展开后的详细内容和操作 */}
            {expanded && (
              <div
                style={{
                  padding: '16px 20px 20px',
                  borderTop: '1px solid var(--border-subtle)',
                }}
                onClick={e => e.stopPropagation()}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 240 }}>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>
                      访问级别：{course.access_level === 'logged_in' ? '普通用户课' : '公开课'}
                      {course.meta ? ` · ${course.meta}` : ''}
                      {' · '}更新于：{formatTime(course.updated_at)}
                    </p>

                    {course.description && (
                      <p style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 12, lineHeight: 1.6 }}>
                        {course.description}
                      </p>
                    )}

                    {course.status === 'rejected' && course.reject_reason && (
                      <p
                        style={{
                          fontSize: 12,
                          color: '#ff4444',
                          marginTop: 8,
                          padding: '8px 10px',
                          borderRadius: 8,
                          background: 'rgba(255,68,68,0.06)',
                          borderLeft: '3px solid #ff4444',
                        }}
                      >
                        驳回理由：{course.reject_reason}
                      </p>
                    )}

                    {rev?.status === 'rejected' && rev.reject_reason && (
                      <p
                        style={{
                          fontSize: 12,
                          color: '#ff4444',
                          marginTop: 8,
                          padding: '8px 10px',
                          borderRadius: 8,
                          background: 'rgba(255,68,68,0.06)',
                          borderLeft: '3px solid #ff4444',
                        }}
                      >
                        修改驳回理由：{rev.reject_reason}
                      </p>
                    )}

                    {isPublished && stat && (
                      <div
                        style={{
                          marginTop: 14,
                          paddingTop: 12,
                          borderTop: '1px solid var(--border-subtle)',
                          display: 'flex',
                          gap: 18,
                          flexWrap: 'wrap',
                          fontSize: 13,
                          color: 'var(--text-secondary)',
                        }}
                      >
                        <span>总课时 <b style={{ color: 'var(--text-primary)', fontFamily: 'Orbitron, sans-serif' }}>{stat.total_lessons}</b></span>
                        <span>学习人数 <b style={{ color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{stat.learner_count}</b></span>
                        <span>打卡次数 <b style={{ color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{stat.checkin_count}</b></span>
                        <span>完课人数 <b style={{ color: 'var(--green)', fontFamily: 'Orbitron, sans-serif' }}>{stat.completed_count}</b></span>
                        <span>平均进度 <b style={{ color: 'var(--text-primary)', fontFamily: 'Orbitron, sans-serif' }}>{stat.avg_progress}%</b></span>
                      </div>
                    )}

                    {!isPublished && (
                      <p style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 12 }}>
                        审核通过发布后，这里会显示：学习人数 / 打卡次数 / 完课人数 / 平均进度。
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                    {isPublished && (
                      <Link
                        href={`/dashboard/courses/${course.id}/stats`}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 8,
                          border: '1px solid var(--green)',
                          color: 'var(--green)',
                          textDecoration: 'none',
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        查看统计
                      </Link>
                    )}

                    {!revPending && course.status !== 'pending' && (
                      <Link
                        href={`/dashboard/courses/${course.id}/edit`}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 8,
                          border: '1px solid var(--cyan)',
                          color: 'var(--cyan)',
                          textDecoration: 'none',
                          fontSize: 12,
                        }}
                      >
                        编辑
                      </Link>
                    )}

                    <Link
                      href={`/dashboard/courses/${course.id}/preview`}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 8,
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-secondary)',
                        textDecoration: 'none',
                        fontSize: 12,
                      }}
                    >
                      预览
                    </Link>

                    {(course.status === 'draft' || course.status === 'rejected') && !rev && (
                      <button
                        onClick={() => handleSubmit(course.id)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 8,
                          border: 'none',
                          background: 'var(--cyan)',
                          color: '#05070d',
                          fontSize: 12,
                          cursor: 'pointer',
                          fontWeight: 700,
                        }}
                      >
                        提交审核
                      </button>
                    )}

                    {rev && !revPending && (
                      <button
                        onClick={() => handleSubmit(course.id, rev.id)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 8,
                          border: 'none',
                          background: 'var(--cyan)',
                          color: '#05070d',
                          fontSize: 12,
                          cursor: 'pointer',
                          fontWeight: 700,
                        }}
                      >
                        提交修改审核
                      </button>
                    )}

                    {(course.status === 'draft' || course.status === 'rejected') && !rev && (
                      <button
                        onClick={() => handleDeleteCourse(course.id)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 8,
                          border: '1px solid #ff4444',
                          color: '#ff4444',
                          background: 'transparent',
                          fontSize: 12,
                          cursor: 'pointer',
                        }}
                      >
                        删除
                      </button>
                    )}

                    {rev && (rev.status === 'draft' || rev.status === 'rejected') && (
                      <button
                        onClick={() => handleDeleteRevision(rev.id)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 8,
                          border: '1px solid #ff4444',
                          color: '#ff4444',
                          background: 'transparent',
                          fontSize: 12,
                          cursor: 'pointer',
                        }}
                      >
                        删除修改
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}