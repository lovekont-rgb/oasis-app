'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import type {
  CourseStatItem,
  CourseStatsSummary,
  LessonStatItem,
  SuperAdminUserCourseDetail,
  SuperAdminLearnerOverview,
} from '@/lib/course-stats'
import { exportWorkbookToExcel } from '@/lib/export-excel'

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
  if (status === 'approved') return { text: '已发布', color: 'var(--green)' }
  if (status === 'pending') return { text: '审核中', color: 'var(--warn)' }
  if (status === 'rejected') return { text: '已驳回', color: '#ff4444' }
  return { text: '草稿', color: 'var(--text-dim)' }
}

function todayStr() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const thStyle: React.CSSProperties = {
  padding: '14px 16px',
  borderBottom: '1px solid var(--border-subtle)',
  whiteSpace: 'nowrap',
}

const thCenterStyle: React.CSSProperties = {
  ...thStyle,
  textAlign: 'center',
}

const tdCenterStyle: React.CSSProperties = {
  padding: '14px 16px',
  textAlign: 'center',
  whiteSpace: 'nowrap',
}

export default function CourseStatsClient({
  stats,
  summary,
  lessonStatsMap = {},
  userDetailsByCourse = {},
  learnerOverview = [],
  isSuperAdmin,
}: {
  stats: CourseStatItem[]
  summary: CourseStatsSummary
  lessonStatsMap?: Record<number, LessonStatItem[]>
  userDetailsByCourse?: Record<number, SuperAdminUserCourseDetail[]>
  learnerOverview?: SuperAdminLearnerOverview[]
  isSuperAdmin: boolean
}) {
  const [activeTab, setActiveTab] = useState<'courses' | 'learners'>('courses')
  const [q, setQ] = useState('')
  const [sortBy, setSortBy] = useState<'learner' | 'checkin' | 'completed' | 'recent'>('learner')
  const [onlyPublished, setOnlyPublished] = useState(true)
  const [sourceFilter, setSourceFilter] = useState<'all' | 'official' | 'user'>('all')
  const [groupFilter, setGroupFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const groupOptions = useMemo(() => {
    const set = new Set<string>()
    stats.forEach(s => {
      if (s.group_name) set.add(s.group_name)
    })
    return Array.from(set)
  }, [stats])

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase()
    let list = [...stats]

    if (onlyPublished) {
      list = list.filter(s => s.status === 'approved')
    }
    if (isSuperAdmin) {
      if (sourceFilter !== 'all') {
        list = list.filter(s => (sourceFilter === 'official' ? !s.author_id : !!s.author_id))
      }
      if (groupFilter !== 'all') {
        list = list.filter(s => s.group_name === groupFilter)
      }
      if (statusFilter !== 'all') {
        list = list.filter(s => s.status === statusFilter)
      }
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
  }, [stats, q, sortBy, onlyPublished, sourceFilter, groupFilter, statusFilter, isSuperAdmin])

  const filteredLearners = useMemo(() => {
    const kw = q.trim().toLowerCase()
    let list = [...learnerOverview]
    if (kw) {
      list = list.filter(
        u =>
          u.name.toLowerCase().includes(kw) ||
          u.email.toLowerCase().includes(kw) ||
          u.user_id.toLowerCase().includes(kw)
      )
    }
    return list
  }, [learnerOverview, q])

  const handleExportFilteredCourses = () => {
    exportWorkbookToExcel(`OASIS筛选课程汇总_${todayStr()}.xls`, [
      {
        name: '课程汇总',
        columns: [
          { key: 'course_id', label: '课程ID', width: 80 },
          { key: 'title', label: '课程名称', width: 220 },
          { key: 'author_type', label: '来源', width: 90 },
          { key: 'author_name', label: '作者', width: 120 },
          { key: 'group_name', label: '大模块', width: 130 },
          { key: 'access_level', label: '访问级别', width: 110 },
          { key: 'status', label: '状态', width: 90 },
          { key: 'total_lessons', label: '总课时', width: 80 },
          { key: 'learner_count', label: '学习人数', width: 90 },
          { key: 'checkin_count', label: '打卡次数', width: 90 },
          { key: 'completed_count', label: '完课人数', width: 90 },
          { key: 'avg_progress', label: '平均进度(%)', width: 110 },
          { key: 'last_learned_at', label: '最近学习时间', width: 170 },
        ],
        rows: filtered.map(s => ({
          course_id: s.course_id,
          title: s.title,
          author_type: s.author_id ? '用户上传' : '官方',
          author_name: s.author_name,
          group_name: s.group_name,
          access_level: accessLabel(s.access_level),
          status: statusLabel(s.status).text,
          total_lessons: s.total_lessons,
          learner_count: s.learner_count,
          checkin_count: s.checkin_count,
          completed_count: s.completed_count,
          avg_progress: s.avg_progress,
          last_learned_at: formatTime(s.last_learned_at),
        })),
      },
    ])
  }

  const handleExportAll = () => {
    const summaryRows = [
      { metric: '已发布课程数', value: summary.approved_course_count },
      { metric: '全部课程数', value: summary.total_course_count },
      { metric: '未发布课程数（草稿/待审/驳回）', value: summary.unpublished_course_count || 0 },
      { metric: '官方课程数', value: summary.official_course_count || 0 },
      { metric: '用户上传课程数', value: summary.user_course_count || 0 },
      { metric: '累计学习人数（去重）', value: summary.total_learners },
      { metric: '累计打卡次数', value: summary.total_checkins },
      { metric: '完课总人次', value: summary.total_completed },
      { metric: '全站平均完课率(%)', value: summary.avg_completion_rate || 0 },
      { metric: '导出时间', value: formatTime(new Date().toISOString()) },
    ]

    const courseRows = stats.map(s => ({
      course_id: s.course_id,
      title: s.title,
      author_type: s.author_id ? '用户上传' : '官方',
      author_name: s.author_name,
      group_name: s.group_name,
      access_level: accessLabel(s.access_level),
      status: statusLabel(s.status).text,
      total_lessons: s.total_lessons,
      learner_count: s.learner_count,
      checkin_count: s.checkin_count,
      completed_count: s.completed_count,
      avg_progress: s.avg_progress,
      last_learned_at: formatTime(s.last_learned_at),
    }))

    const lessonRows: any[] = []
    stats.forEach(s => {
      const list = lessonStatsMap[s.course_id] || []
      list.forEach((ls, idx) => {
        lessonRows.push({
          course_id: s.course_id,
          course_title: s.title,
          lesson_index: idx + 1,
          lesson_title: ls.title,
          done_count: ls.doneCount,
          rate: ls.rate,
          learner_count: s.learner_count,
        })
      })
    })

    const userCourseRows: any[] = []
    stats.forEach(s => {
      const list = userDetailsByCourse[s.course_id] || []
      list.forEach(u => {
        userCourseRows.push({
          course_id: s.course_id,
          course_title: s.title,
          user_name: u.name,
          email: u.email,
          user_id: u.user_id,
          done_lessons: u.done_lessons,
          total_lessons: u.total_lessons,
          progress_rate: u.progress_rate,
          completed: u.completed ? '已完课' : '学习中',
          first_learned_at: formatTime(u.first_learned_at),
          last_learned_at: formatTime(u.last_learned_at),
        })
      })
    })

    const learnerRows = learnerOverview.map(u => ({
      user_name: u.name,
      email: u.email,
      user_id: u.user_id,
      learned_course_count: u.learned_course_count,
      completed_course_count: u.completed_course_count,
      total_checkins: u.total_checkins,
      last_learned_at: formatTime(u.last_learned_at),
    }))

    exportWorkbookToExcel(`OASIS全站课程学习统计_${todayStr()}.xls`, [
      {
        name: '总览',
        columns: [
          { key: 'metric', label: '指标', width: 220 },
          { key: 'value', label: '数值', width: 180 },
        ],
        rows: summaryRows,
      },
      {
        name: '课程汇总',
        columns: [
          { key: 'course_id', label: '课程ID', width: 80 },
          { key: 'title', label: '课程名称', width: 220 },
          { key: 'author_type', label: '来源', width: 90 },
          { key: 'author_name', label: '作者', width: 120 },
          { key: 'group_name', label: '大模块', width: 130 },
          { key: 'access_level', label: '访问级别', width: 110 },
          { key: 'status', label: '状态', width: 90 },
          { key: 'total_lessons', label: '总课时', width: 80 },
          { key: 'learner_count', label: '学习人数', width: 90 },
          { key: 'checkin_count', label: '打卡次数', width: 90 },
          { key: 'completed_count', label: '完课人数', width: 90 },
          { key: 'avg_progress', label: '平均进度(%)', width: 110 },
          { key: 'last_learned_at', label: '最近学习时间', width: 170 },
        ],
        rows: courseRows,
      },
      {
        name: '课时完成明细',
        columns: [
          { key: 'course_id', label: '课程ID', width: 80 },
          { key: 'course_title', label: '课程名称', width: 220 },
          { key: 'lesson_index', label: '课时序号', width: 80 },
          { key: 'lesson_title', label: '课时标题', width: 220 },
          { key: 'done_count', label: '完成人数', width: 90 },
          { key: 'learner_count', label: '学习人数', width: 90 },
          { key: 'rate', label: '完成率(%)', width: 100 },
        ],
        rows: lessonRows,
      },
      {
        name: '学员课程明细',
        columns: [
          { key: 'course_id', label: '课程ID', width: 80 },
          { key: 'course_title', label: '课程名称', width: 220 },
          { key: 'user_name', label: '学员', width: 130 },
          { key: 'email', label: '邮箱', width: 180 },
          { key: 'done_lessons', label: '已完成课时', width: 100 },
          { key: 'total_lessons', label: '总课时', width: 80 },
          { key: 'progress_rate', label: '完成率(%)', width: 100 },
          { key: 'completed', label: '是否完课', width: 90 },
          { key: 'first_learned_at', label: '首次学习时间', width: 170 },
          { key: 'last_learned_at', label: '最近学习时间', width: 170 },
        ],
        rows: userCourseRows,
      },
      {
        name: '学员总览',
        columns: [
          { key: 'user_name', label: '学员', width: 130 },
          { key: 'email', label: '邮箱', width: 180 },
          { key: 'user_id', label: '用户ID', width: 280 },
          { key: 'learned_course_count', label: '学习课程数', width: 100 },
          { key: 'completed_course_count', label: '完课课程数', width: 100 },
          { key: 'total_checkins', label: '累计打卡次数', width: 110 },
          { key: 'last_learned_at', label: '最近学习时间', width: 170 },
        ],
        rows: learnerRows,
      },
    ])
  }

  return (
    <div>
      {/* 顶部汇总卡片 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16, marginBottom: 20 }}>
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

      {/* 超级管理员专属看板 */}
      {isSuperAdmin && (
        <div
          className="ui-card"
          style={{
            padding: 20,
            marginBottom: 20,
            borderColor: 'rgba(255,215,0,0.45)',
            background: 'linear-gradient(135deg, rgba(255,215,0,0.06), rgba(0,212,255,0.04))',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#ffd700' }}>
                ⭐ 超级管理员专属统计与导出
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                可查看全站来源分布、学员总览，并导出多工作表 Excel（含学员明细）。
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleExportAll}
                style={{
                  padding: '10px 18px',
                  borderRadius: 100,
                  border: 'none',
                  background: 'linear-gradient(120deg, var(--cyan), #4ae0ff)',
                  color: '#05070d',
                  fontWeight: 800,
                  fontSize: 13,
                  cursor: 'pointer',
                  boxShadow: '0 0 18px rgba(0,212,255,0.3)',
                }}
              >
                ⬇ 导出全站统计 Excel（多工作表）
              </button>
              <button
                type="button"
                onClick={handleExportFilteredCourses}
                style={{
                  padding: '10px 16px',
                  borderRadius: 100,
                  border: '1px solid var(--cyan)',
                  background: 'transparent',
                  color: 'var(--cyan)',
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                导出当前筛选课程汇总
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
            <div style={{ padding: 12, borderRadius: 10, background: 'rgba(0,0,0,0.25)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>官方课程</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{summary.official_course_count || 0}</div>
            </div>
            <div style={{ padding: 12, borderRadius: 10, background: 'rgba(0,0,0,0.25)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>用户上传课程</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>{summary.user_course_count || 0}</div>
            </div>
            <div style={{ padding: 12, borderRadius: 10, background: 'rgba(0,0,0,0.25)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>未发布课程</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--warn)', fontFamily: 'Orbitron, sans-serif' }}>{summary.unpublished_course_count || 0}</div>
            </div>
            <div style={{ padding: 12, borderRadius: 10, background: 'rgba(0,0,0,0.25)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>全站平均完课率</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--green)', fontFamily: 'Orbitron, sans-serif' }}>{summary.avg_completion_rate || 0}%</div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 切换（仅超管有学员总览） */}
      {isSuperAdmin && (
        <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
          <button
            onClick={() => setActiveTab('courses')}
            style={{
              padding: '8px 20px',
              borderRadius: 100,
              border: 'none',
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: 13,
              background: activeTab === 'courses' ? 'var(--cyan)' : 'rgba(255,255,255,0.06)',
              color: activeTab === 'courses' ? '#05070d' : 'var(--text-secondary)',
            }}
          >
            课程汇总 ({stats.length})
          </button>
          <button
            onClick={() => setActiveTab('learners')}
            style={{
              padding: '8px 20px',
              borderRadius: 100,
              border: 'none',
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: 13,
              background: activeTab === 'learners' ? 'var(--cyan)' : 'rgba(255,255,255,0.06)',
              color: activeTab === 'learners' ? '#05070d' : 'var(--text-secondary)',
            }}
          >
            学员总览 ({learnerOverview.length})
          </button>
        </div>
      )}

      {/* 筛选栏 */}
      <div className="ui-card" style={{ padding: 16, marginBottom: 20, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder={activeTab === 'courses' ? '搜索课程名 / 作者 / 大模块...' : '搜索学员姓名 / 邮箱...'}
          style={{ flex: 1, minWidth: 200, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }}
        />

        {activeTab === 'courses' && (
          <>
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

            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-secondary)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
              <input type="checkbox" checked={onlyPublished} onChange={e => setOnlyPublished(e.target.checked)} />
              只看已发布
            </label>

            {isSuperAdmin && (
              <>
                <select
                  value={sourceFilter}
                  onChange={e => setSourceFilter(e.target.value as any)}
                  style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }}
                >
                  <option value="all">全部来源</option>
                  <option value="official">官方课程</option>
                  <option value="user">用户上传</option>
                </select>

                <select
                  value={groupFilter}
                  onChange={e => setGroupFilter(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }}
                >
                  <option value="all">全部大模块</option>
                  {groupOptions.map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-subtle)', background: 'var(--bg-void)', color: 'white' }}
                >
                  <option value="all">全部状态</option>
                  <option value="approved">已发布</option>
                  <option value="pending">审核中</option>
                  <option value="rejected">已驳回</option>
                  <option value="draft">草稿</option>
                </select>
              </>
            )}
          </>
        )}
      </div>

      {/* 课程汇总表格 */}
      {activeTab === 'courses' && (
        <div className="ui-card" style={{ padding: 0, overflowX: 'auto' }}>
          <table style={{ width: '100%', minWidth: isSuperAdmin ? 1150 : 1000, borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: 'rgba(0,212,255,0.05)', color: 'var(--cyan)', fontSize: 13 }}>
                <th style={thStyle}>课程</th>
                {isSuperAdmin && <th style={thCenterStyle}>来源</th>}
                <th style={thStyle}>作者</th>
                <th style={thStyle}>大模块</th>
                <th style={thCenterStyle}>总课时</th>
                <th style={thCenterStyle}>学习人数</th>
                <th style={thCenterStyle}>打卡次数</th>
                <th style={thCenterStyle}>完课人数</th>
                <th style={thCenterStyle}>平均进度</th>
                <th style={{ ...thStyle, textAlign: 'center' }}>最近学习</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>操作</th>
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
                          <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 2, whiteSpace: 'nowrap' }}>
                            {accessLabel(item.access_level)} · <span style={{ color: st.color }}>{st.text}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {isSuperAdmin && (
                      <td style={tdCenterStyle}>
                        <span
                          style={{
                            display: 'inline-block',
                            whiteSpace: 'nowrap',
                            fontSize: 11,
                            padding: '3px 10px',
                            lineHeight: 1.4,
                            borderRadius: 100,
                            border: '1px solid',
                            borderColor: item.author_id ? 'var(--cyan)' : '#ffd700',
                            color: item.author_id ? 'var(--cyan)' : '#ffd700',
                          }}
                        >
                          {item.author_id ? '用户上传' : '官方'}
                        </span>
                      </td>
                    )}

                    <td style={{ padding: '14px 16px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                      {item.author_name}
                    </td>
                    <td style={{ padding: '14px 16px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                      {item.group_name}
                    </td>
                    <td style={{ ...tdCenterStyle, color: 'var(--text-primary)', fontFamily: 'Orbitron, sans-serif' }}>
                      {item.total_lessons}
                    </td>
                    <td style={{ ...tdCenterStyle, color: 'var(--cyan)', fontWeight: 700, fontFamily: 'Orbitron, sans-serif' }}>
                      {item.learner_count}
                    </td>
                    <td style={{ ...tdCenterStyle, color: 'var(--text-primary)', fontFamily: 'Orbitron, sans-serif' }}>
                      {item.checkin_count}
                    </td>
                    <td style={{ ...tdCenterStyle, color: 'var(--green)', fontWeight: 700, fontFamily: 'Orbitron, sans-serif' }}>
                      {item.completed_count}
                    </td>
                    <td style={{ ...tdCenterStyle, color: 'var(--text-secondary)' }}>
                      {item.avg_progress}%
                    </td>
                    <td style={{ ...tdCenterStyle, color: 'var(--text-dim)' }}>
                      {formatTime(item.last_learned_at)}
                    </td>
                    <td style={{ padding: '14px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <Link
                        href={`/admin/course-stats/${item.course_id}`}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 6,
                          border: '1px solid var(--cyan)',
                          color: 'var(--cyan)',
                          textDecoration: 'none',
                          fontSize: 12,
                          whiteSpace: 'nowrap',
                          display: 'inline-block',
                        }}
                      >
                        {isSuperAdmin ? '详细统计' : '查看总览'}
                      </Link>
                    </td>
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={isSuperAdmin ? 11 : 10} style={{ padding: 40, textAlign: 'center', color: 'var(--text-dim)' }}>
                    暂无符合条件的课程统计数据。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 学员总览表格（超管） */}
      {isSuperAdmin && activeTab === 'learners' && (
        <div className="ui-card" style={{ padding: 0, overflowX: 'auto' }}>
          <table style={{ width: '100%', minWidth: 820, borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: 'rgba(255,215,0,0.06)', color: '#ffd700', fontSize: 13 }}>
                <th style={thStyle}>学员</th>
                <th style={thStyle}>邮箱</th>
                <th style={thCenterStyle}>学习课程数</th>
                <th style={thCenterStyle}>完课课程数</th>
                <th style={thCenterStyle}>累计打卡次数</th>
                <th style={{ ...thStyle, textAlign: 'center' }}>最近学习时间</th>
              </tr>
            </thead>
            <tbody>
              {filteredLearners.map(u => (
                <tr key={u.user_id} style={{ borderBottom: '1px solid var(--border-subtle)', fontSize: 13 }}>
                  <td style={{ padding: '14px 16px', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                    {u.name}
                  </td>
                  <td style={{ padding: '14px 16px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                    {u.email || '—'}
                  </td>
                  <td style={{ ...tdCenterStyle, color: 'var(--cyan)', fontFamily: 'Orbitron, sans-serif' }}>
                    {u.learned_course_count}
                  </td>
                  <td style={{ ...tdCenterStyle, color: 'var(--green)', fontFamily: 'Orbitron, sans-serif' }}>
                    {u.completed_course_count}
                  </td>
                  <td style={{ ...tdCenterStyle, color: 'var(--text-primary)', fontFamily: 'Orbitron, sans-serif' }}>
                    {u.total_checkins}
                  </td>
                  <td style={{ ...tdCenterStyle, color: 'var(--text-dim)' }}>
                    {formatTime(u.last_learned_at)}
                  </td>
                </tr>
              ))}
              {filteredLearners.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ padding: 40, textAlign: 'center', color: 'var(--text-dim)' }}>
                    暂无学员学习数据。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}