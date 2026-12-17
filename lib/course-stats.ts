import { createClient } from '@/lib/supabase/server'

export type CourseStatItem = {
  course_id: number
  title: string
  icon: string
  status: string
  access_level: string
  author_id: string | null
  author_name: string
  group_id: number | null
  group_name: string
  total_lessons: number
  learner_count: number
  checkin_count: number
  completed_count: number
  avg_progress: number
  last_learned_at: string | null
}

export type CourseStatsSummary = {
  approved_course_count: number
  total_course_count: number
  total_learners: number
  total_checkins: number
  total_completed: number
}

export function countLessons(chapters: any[]): number {
  if (!Array.isArray(chapters)) return 0
  return chapters.reduce((sum, ch) => sum + (Array.isArray(ch?.lessons) ? ch.lessons.length : 0), 0)
}

async function fetchAllRows(supabase: any, table: string, select: string) {
  const pageSize = 1000
  let from = 0
  const all: any[] = []
  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(select)
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1)
    if (error || !data || data.length === 0) break
    all.push(...data)
    if (data.length < pageSize) break
    from += pageSize
  }
  return all
}

export async function computeCourseStats() {
  const supabase = await createClient()

  const [courses, groups, profiles, progress] = await Promise.all([
    fetchAllRows(
      supabase,
      'courses',
      'id, title, icon, status, access_level, author_id, group_id, chapters'
    ),
    fetchAllRows(supabase, 'course_groups', 'id, name'),
    fetchAllRows(supabase, 'profiles', 'id, username, email'),
    fetchAllRows(
      supabase,
      'learning_progress',
      'id, user_id, course_id, lesson_title, created_at'
    ),
  ])

  const groupMap = new Map<number, string>()
  for (const g of groups) groupMap.set(Number(g.id), g.name || '未分组')

  const profileMap = new Map<string, any>()
  for (const p of profiles) profileMap.set(p.id, p)

  const progressByCourse = new Map<number, any[]>()
  const allLearners = new Set<string>()
  for (const row of progress) {
    if (!row.user_id) continue
    allLearners.add(row.user_id)
    const cid = Number(row.course_id)
    if (!progressByCourse.has(cid)) progressByCourse.set(cid, [])
    progressByCourse.get(cid)!.push(row)
  }

  const stats: CourseStatItem[] = courses.map((course: any) => {
    const cid = Number(course.id)
    const records = progressByCourse.get(cid) || []
    const totalLessons = countLessons(course.chapters || [])

    const userLessons = new Map<string, Set<string>>()
    let lastLearnedAt: string | null = null

    for (const r of records) {
      if (!r.user_id) continue
      if (!userLessons.has(r.user_id)) userLessons.set(r.user_id, new Set())
      if (r.lesson_title) userLessons.get(r.user_id)!.add(r.lesson_title)
      if (r.created_at && (!lastLearnedAt || r.created_at > lastLearnedAt)) {
        lastLearnedAt = r.created_at
      }
    }

    let completedCount = 0
    let totalFinishedLessons = 0
    userLessons.forEach((set) => {
      totalFinishedLessons += set.size
      if (totalLessons > 0 && set.size >= totalLessons) {
        completedCount += 1
      }
    })

    const learnerCount = userLessons.size
    const avgProgress =
      learnerCount > 0 && totalLessons > 0
        ? Math.min(100, Math.round((totalFinishedLessons / (learnerCount * totalLessons)) * 100))
        : 0

    const authorProfile = course.author_id ? profileMap.get(course.author_id) : null
    const authorName = course.author_id
      ? authorProfile?.username || authorProfile?.email || '未知用户'
      : '官方'

    return {
      course_id: cid,
      title: course.title || '未命名课程',
      icon: course.icon || '📚',
      status: course.status || 'approved',
      access_level: course.access_level || 'public',
      author_id: course.author_id || null,
      author_name: authorName,
      group_id: course.group_id || null,
      group_name: course.group_id ? groupMap.get(Number(course.group_id)) || '未分组' : '未分组',
      total_lessons: totalLessons,
      learner_count: learnerCount,
      checkin_count: records.length,
      completed_count: completedCount,
      avg_progress: avgProgress,
      last_learned_at: lastLearnedAt,
    }
  })

  stats.sort((a, b) => {
    if (b.learner_count !== a.learner_count) return b.learner_count - a.learner_count
    if (b.checkin_count !== a.checkin_count) return b.checkin_count - a.checkin_count
    return b.course_id - a.course_id
  })

  const statsMap: Record<number, CourseStatItem> = {}
  for (const s of stats) statsMap[s.course_id] = s

  const summary: CourseStatsSummary = {
    approved_course_count: stats.filter((s) => s.status === 'approved').length,
    total_course_count: stats.length,
    total_learners: allLearners.size,
    total_checkins: progress.length,
    total_completed: stats.reduce((sum, s) => sum + s.completed_count, 0),
  }

  return { stats, statsMap, summary }
}