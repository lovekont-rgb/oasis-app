'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from '@/app/components/Toast'
import { submitUserCourse, deleteUserCourse, deleteUserRevision } from './actions'

export default function CoursesClient({ initialCourses, initialRevisions }: { initialCourses: any[]; initialRevisions: any[] }) {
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
        const statusText = course.status === 'approved'
          ? (revPending ? '修改待审核' : rev ? `修改${rev.status === 'rejected' ? '被驳回' : '草稿'}` : '已发布')
          : course.status === 'pending' ? '审核中'
          : course.status === 'rejected' ? '已驳回' : '草稿'
        const statusColor = course.status === 'approved' && !revPending ? 'var(--green)' : course.status === 'rejected' || rev?.status === 'rejected' ? '#ff4444' : 'var(--warn)'

        return (
          <div key={course.id} className="ui-card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>{course.title}</h3>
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
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-start' }}>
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