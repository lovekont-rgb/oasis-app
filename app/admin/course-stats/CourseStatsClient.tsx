'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import type { CourseStatItem, CourseStatsSummary } from '@/lib/course-stats'

function formatTime(t: string | null) {
  if (!t) return '暂无'
  const d = new Date(t)
  if (isNaN(d.getTime())) return '暂无'
  return d.toLocaleString()
}

function accessLabel(level: string) {
  if (level === 'logged_in') return '普通用户课'
  if (level === 'advanced') return '进阶课'
  if (level === 'private') return '内部课'
  return '公开课'
}

function statusLabel(status: string) {
  if (status === 'approved') return { text: '已发布', color: 'var(--green)' }
  if (status === 'pending') return { text: '审核中', color: 'var(--warn)' }
  if (status === 'rejected') return { text: '已驳回', color: '#ff4444' }
  return { text: '草稿', color: 'var(--text-dim)' }
}

export default function CourseStatsClient({
  stats,
  summary,
  isSuperAdmin,
}: {
  stats: CourseStatItem[]
  summary: CourseStatsSummary
  isSuperAdmin: boolean
}) {
  const [q, setQ] = useState('')
  const [sortBy, setSortBy] = useState<'learner' | 'checkin' | 'completed' | 'recent'>('learner')
  const [onlyPublished, setOnlyPublished] = useState(true)

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase()
    let list = [...stats]

    if (onlyPublished) {
      list = list.filter(s => s.status === 'approved')
    }

    if (kw) {
      list = list.filter(
        s =>
          s.title.toLowerCase().includes(kw) ||
          s.author_name.toLowerCase().includes(kw) ||
          s.group_name.toLowerCase().includes(kw)
      )
    }

    list.sort((a, b) => {
      if (sortBy === 'learner') return b.learner_count - a.learner_count || b.checkin_count - a.checkin_count
      if (sortBy === 'checkin') return b.checkin_count - a.checkin_count
      if (sortBy === 'completed') return b.completed_count - a.completed_count
      const ta = a.last_learned_at ? new Date(a.last_learned_at).getTime() : 0
      const tb = b.last_learned_at ? new Date(b.last_learned_at).getTime() : 0
      return tb - ta
    })

    return list
  }, [stats, q, sortBy, onlyPublished])

  return (
    <div>
      {/* 顶部汇总卡片 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, marginBottom: 24 }}>
        <div className="ui-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>已发布课程</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>
            {summary.approved_course_count}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>全部课程 {summary.total_course_count} 门</div>
        </div>
        <div className="ui-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>累计学习人数</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>
            {summary.total_learners}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>去重后的真实账号数</div>
        </div>
        <div className="ui-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>累计打卡次数</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>
            {summary.total_checkins}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>所有课时完成记录</div>
        </div>
        <div className="ui-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>完课总人次</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>
            {summary.total_completed}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>学完整门课的人数之和</div>
        </div>
      </div>

      {/* 筛选栏 */}
      <div className="ui-card" style={{ padding: 16, marginBottom: 20, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="搜索课程名 / 作者 / 大模块..."
          style={{ flex: 1, minWidth: 200, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }}
        />
        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value as any)}
          style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }}
        >
          <option value="learner">按学习人数排序</option>
          <option value="checkin">按打卡次数排序</option>
          <option value="completed">按完课人数排序</option>
          <option value="recent">按最近学习时间排序</option>
        </select>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-secondary)', cursor: 'pointer' }}>
          <input type="checkbox" checked={onlyPublished} onChange={e => setOnlyPublished(e.target.checked)} />
          只看已发布课程
        </label>
      </div>

      {/* 统计表格 */}
      <div className="ui-card" style={{ padding: 0, overflowX: 'auto' }}>
        <table style={{ width: '100%', minWidth: 900, borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: 'rgba(0,212,255,0.05)', color: 'var(--cyan)', fontSize: 13 }}>
              <th style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-subtle)' }}>课程</th>
              <th style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-subtle)' }}>作者</th>
              <th style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-subtle)' }}>大模块</th>
              <th style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-subtle)' }}>总课时</th>
              <th style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-subtle)' }}>学习人数</th>
              <th style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-subtle)' }}>打卡次数</th>
              <th style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-subtle)' }}>完课人数</th>
              <th style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-subtle)' }}>平均进度</th>
              <th style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-subtle)' }}>最近学习</th>
              <th style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-subtle)', textAlign: 'right' }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(item => {
              const st = statusLabel(item.status)
              return (
                <tr key={item.course_id} style={{ borderBottom: '1px solid var(--border-subtle)', fontSize: 13 }}>
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span>{item.icon}</span>
                      <div>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{item.title}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 2 }}>
                          {accessLabel(item.access_level)} · <span style={{ color: st.color }}>{st.text}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '14px 16px', color: 'var(--text-secondary)' }}>{item.author_name}</td>
                  <td style={{ padding: '14px 16px', color: 'var(--text-secondary)' }}>{item.group_name}</td>
                  <td style={{ padding: '14px 16px', color: 'var(--text-primary)', fontFamily: 'Orbitron, sans-serif' }}>{item.total_lessons}</td>
                  <td style={{ padding: '14px 16px', color: 'var(--cyan)', fontWeight: 700, fontFamily: 'Orbitron, sans-serif' }}>{item.learner_count}</td>
                  <td style={{ padding: '14px 16px', color: 'var(--text-primary)', fontFamily: 'Orbitron, sans-serif' }}>{item.checkin_count}</td>
                  <td style={{ padding: '14px 16px', color: 'var(--green)', fontWeight: 700, fontFamily: 'Orbitron, sans-serif' }}>{item.completed_count}</td>
                  <td style={{ padding: '14px 16px', color: 'var(--text-secondary)' }}>{item.avg_progress}%</td>
                  <td style={{ padding: '14px 16px', color: 'var(--text-dim)' }}>{formatTime(item.last_learned_at)}</td>
                  <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                    <Link
                      href={`/admin/course-stats/${item.course_id}`}
                      style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid var(--cyan)', color: 'var(--cyan)', textDecoration: 'none', fontSize: 12, whiteSpace: 'nowrap' }}
                    >
                      {isSuperAdmin ? '详细统计' : '查看总览'}
                    </Link>
                  </td>
                </tr>
              )
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={10} style={{ padding: 40, textAlign: 'center', color: 'var(--text-dim)' }}>
                  暂无符合条件的课程统计数据。
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}