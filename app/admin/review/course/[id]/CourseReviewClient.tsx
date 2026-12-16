'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from '@/app/components/Toast'
import {
  approveCourse,
  rejectCourse,
  approveCourseRevision,
  rejectCourseRevision,
} from '../../actions'

export default function CourseReviewClient({
  courseId,
  revisionId,
  isRevision,
}: {
  courseId: number
  revisionId?: number
  isRevision: boolean
}) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [showReject, setShowReject] = useState(false)
  const [reason, setReason] = useState('')

  const onApprove = async () => {
    setLoading(true)
    const res =
      isRevision && revisionId
        ? await approveCourseRevision(revisionId, courseId)
        : await approveCourse(courseId)
    setLoading(false)
    if (res.success) {
      toast.success('已通过审核')
      router.push('/admin/review')
      router.refresh()
    } else {
      toast.error(res.error || '操作失败')
    }
  }

  const onReject = async () => {
    if (!reason.trim()) {
      toast.warning('请填写驳回理由')
      return
    }
    setLoading(true)
    const res =
      isRevision && revisionId
        ? await rejectCourseRevision(revisionId, reason)
        : await rejectCourse(courseId, reason)
    setLoading(false)
    if (res.success) {
      toast.success('已驳回')
      router.push('/admin/review')
      router.refresh()
    } else {
      toast.error(res.error || '操作失败')
    }
  }

  return (
    <>
      <div style={{ display: 'flex', gap: 12, marginTop: 24, flexWrap: 'wrap' }}>
        <button
          onClick={onApprove}
          disabled={loading}
          style={{
            padding: '12px 32px',
            borderRadius: 100,
            border: 'none',
            background: 'var(--green)',
            color: '#05070d',
            fontWeight: 800,
            cursor: 'pointer',
            fontSize: 15,
          }}
        >
          {loading ? '处理中...' : '通过并发布'}
        </button>
        <button
          onClick={() => setShowReject(true)}
          disabled={loading}
          style={{
            padding: '12px 32px',
            borderRadius: 100,
            border: '1px solid var(--danger)',
            background: 'transparent',
            color: 'var(--danger)',
            fontWeight: 700,
            cursor: 'pointer',
            fontSize: 15,
          }}
        >
          驳回
        </button>
        <button
          onClick={() => router.push('/admin/review')}
          style={{
            padding: '12px 24px',
            borderRadius: 100,
            border: '1px solid var(--border-subtle)',
            background: 'transparent',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
          }}
        >
          返回列表
        </button>
      </div>

      {showReject && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.7)',
            backdropFilter: 'blur(4px)',
            zIndex: 99999,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <div
            style={{
              background: 'var(--bg-void)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 16,
              padding: 24,
              width: '100%',
              maxWidth: 420,
            }}
          >
            <h3 style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 16, color: 'var(--text-primary)' }}>
              填写驳回理由
            </h3>
            <textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              rows={4}
              placeholder="例如：课程内容不完整 / 资源链接失效..."
              style={{
                width: '100%',
                padding: 12,
                borderRadius: 8,
                border: '1px solid var(--border-subtle)',
                background: 'rgba(0,0,0,0.2)',
                color: 'var(--text-primary)',
                marginBottom: 16,
                outline: 'none',
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button
                onClick={() => {
                  setShowReject(false)
                  setReason('')
                }}
                style={{
                  padding: '8px 16px',
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                取消
              </button>
              <button
                onClick={onReject}
                disabled={loading}
                style={{
                  padding: '8px 16px',
                  border: 'none',
                  borderRadius: 8,
                  background: 'var(--danger)',
                  color: '#fff',
                  cursor: 'pointer',
                }}
              >
                确认驳回
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}