'use client'

import { exportWorkbookToExcel } from '@/lib/export-excel'
import type { CourseStatItem, LessonStatItem, SuperAdminUserCourseDetail } from '@/lib/course-stats'

function formatTime(t: string | null) {
  if (!t) return '暂无'
  const d = new Date(t)
  if (isNaN(d.getTime())) return '暂无'
  return d.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false })
}

function todayStr() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function CourseDetailExportClient({
  courseTitle,
  courseMeta,
  stat,
  lessonStats,
  userDetails,
  recentRecords,
}: {
  courseTitle: string
  courseMeta: {
    course_id: number
    author_name: string
    group_name: string
    access_level: string
    status: string
  }
  stat: CourseStatItem | null
  lessonStats: LessonStatItem[]
  userDetails: SuperAdminUserCourseDetail[]
  recentRecords: { lesson_title: string; user_name: string; created_at: string }[]
}) {
  const handleExport = () => {
    const overviewRows = [
      { metric: '课程ID', value: courseMeta.course_id },
      { metric: '课程名称', value: courseTitle },
      { metric: '作者', value: courseMeta.author_name },
      { metric: '大模块', value: courseMeta.group_name },
      { metric: '访问级别', value: courseMeta.access_level },
      { metric: '状态', value: courseMeta.status },
      { metric: '总课时', value: stat?.total_lessons || 0 },
      { metric: '学习人数', value: stat?.learner_count || 0 },
      { metric: '打卡次数', value: stat?.checkin_count || 0 },
      { metric: '完课人数', value: stat?.completed_count || 0 },
      { metric: '平均进度(%)', value: stat?.avg_progress || 0 },
      { metric: '最近学习时间', value: formatTime(stat?.last_learned_at || null) },
      { metric: '导出时间', value: formatTime(new Date().toISOString()) },
    ]

    const lessonRows = lessonStats.map((ls, idx) => ({
      lesson_index: idx + 1,
      lesson_title: ls.title,
      done_count: ls.doneCount,
      rate: ls.rate,
    }))

    const userRows = userDetails.map(u => ({
      user_name: u.name,
      email: u.email,
      user_id: u.user_id,
      done_lessons: u.done_lessons,
      total_lessons: u.total_lessons,
      progress_rate: u.progress_rate,
      completed: u.completed ? '已完课' : '学习中',
      first_learned_at: formatTime(u.first_learned_at),
      last_learned_at: formatTime(u.last_learned_at),
    }))

    const recentRows = recentRecords.map(r => ({
      lesson_title: r.lesson_title,
      user_name: r.user_name,
      created_at: formatTime(r.created_at),
    }))

    const safeTitle = courseTitle.replace(/[:\\/?*\[\]]/g, '_').slice(0, 20)
    exportWorkbookToExcel(`OASIS课程统计_${safeTitle}_${todayStr()}.xls`, [
      {
        name: '课程概览',
        columns: [
          { key: 'metric', label: '指标', width: 180 },
          { key: 'value', label: '数值', width: 220 },
        ],
        rows: overviewRows,
      },
      {
        name: '课时完成率',
        columns: [
          { key: 'lesson_index', label: '序号', width: 70 },
          { key: 'lesson_title', label: '课时标题', width: 260 },
          { key: 'done_count', label: '完成人数', width: 100 },
          { key: 'rate', label: '完成率(%)', width: 100 },
        ],
        rows: lessonRows,
      },
      {
        name: '学员学习明细',
        columns: [
          { key: 'user_name', label: '学员', width: 140 },
          { key: 'email', label: '邮箱', width: 190 },
          { key: 'done_lessons', label: '已完成课时', width: 100 },
          { key: 'total_lessons', label: '总课时', width: 80 },
          { key: 'progress_rate', label: '完成率(%)', width: 100 },
          { key: 'completed', label: '是否完课', width: 90 },
          { key: 'first_learned_at', label: '首次学习时间', width: 170 },
          { key: 'last_learned_at', label: '最近学习时间', width: 170 },
        ],
        rows: userRows,
      },
      {
        name: '最近学习记录',
        columns: [
          { key: 'lesson_title', label: '课时标题', width: 240 },
          { key: 'user_name', label: '学员', width: 140 },
          { key: 'created_at', label: '学习时间', width: 180 },
        ],
        rows: recentRows,
      },
    ])
  }

  return (
    <button
      type="button"
      onClick={handleExport}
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
      ⬇ 导出本课程统计 Excel
    </button>
  )
}