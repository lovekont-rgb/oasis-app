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

export type LessonStatItem = {
  title: string
  doneCount: number
  rate: number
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

async function fetchProgressForCourses(supabase: any, courseIds: number[]) {
  if (!courseIds.length) return []
  const pageSize = 1000
  let from = 0
  const all: any[] = []
  while (true) {
    const { data, error } = await supabase
      .from('learning_progress')
      .select('id, user_id, course_id, lesson_title, created_at')
      .in('course_id', courseIds)
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1)
    if (error || !data || data.length === 0) break
    all.push(...data)
    if (data.length < pageSize) break
    from += pageSize
  }
  return all
}

function computeStatsFromProgress(course: any, records: any[]) {
  const cid = Number(course.id)
  const totalLessons = countLessons(course.chapters || [])

  const userLessons = new Map<string, Set<string>>()
  const lessonUserSets = new Map<string, Set<string>>()
  let lastLearnedAt: string | null = null

  for (const r of records) {
    if (!r.user_id) continue
    if (!userLessons.has(r.user_id)) userLessons.set(r.user_id, new Set())
    if (r.lesson_title) {
      userLessons.get(r.user_id)!.add(r.lesson_title)
      if (!lessonUserSets.has(r.lesson_title)) lessonUserSets.set(r.lesson_title, new Set())
      lessonUserSets.get(r.lesson_title)!.add(r.user_id)
    }
    if (r.created_at && (!lastLearnedAt || r.created_at > lastLearnedAt)) {
      lastLearnedAt = r.created_at
    }
  }

  let completedCount = 0
  let totalFinishedLessons = 0
  userLessons.forEach((set) => {
    totalFinishedLessons += set.size
    if (totalLessons > 0 && set.size >= totalLessons) completedCount += 1
  })

  const learnerCount = userLessons.size
  const avgProgress =
    learnerCount > 0 && totalLessons > 0
      ? Math.min(100, Math.round((totalFinishedLessons / (learnerCount * totalLessons)) * 100))
      : 0

  const orderedTitles: string[] = []
  ;(course.chapters || []).forEach((ch: any) => {
    ;(ch.lessons || []).forEach((l: any) => {
      if (l?.title && !orderedTitles.includes(l.title)) orderedTitles.push(l.title)
    })
  })

  const lessonStats: LessonStatItem[] = orderedTitles.map((title) => {
    const doneCount = lessonUserSets.get(title)?.size || 0
    const rate = learnerCount > 0 ? Math.round((doneCount / learnerCount) * 100) : 0
    return { title, doneCount, rate }
  })

  return {
    course_id: cid,
    total_lessons: totalLessons,
    learner_count: learnerCount,
    checkin_count: records.length,
    completed_count: completedCount,
    avg_progress: avgProgress,
    last_learned_at: lastLearnedAt,
    lessonStats,
  }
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
    const computed = computeStatsFromProgress(course, records)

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
      total_lessons: computed.total_lessons,
      learner_count: computed.learner_count,
      checkin_count: computed.checkin_count,
      completed_count: computed.completed_count,
      avg_progress: computed.avg_progress,
      last_learned_at: computed.last_learned_at,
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

// ===== 普通作者自己的课程统计（只给汇总，不暴露学员名单） =====
export async function computeAuthorCourseStats(authorId: string) {
  const supabase = await createClient()

  const { data: courses } = await supabase
    .from('courses')
    .select('id, title, icon, status, access_level, author_id, group_id, chapters')
    .eq('author_id', authorId)
    .order('id', { ascending: true })

  const courseList = courses || []
  if (courseList.length === 0) {
    return {
      statsMap: {} as Record<number, CourseStatItem>,
      lessonStatsMap: {} as Record<number, LessonStatItem[]>,
      summary: {
        total_courses: 0,
        total_learners: 0,
        total_checkins: 0,
        total_completed: 0,
      },
    }
  }

  const courseIds = courseList.map((c: any) => Number(c.id))
  const progress = await fetchProgressForCourses(supabase, courseIds)

  // 分组名称
  const groupIds = Array.from(new Set(courseList.map((c: any) => c.group_id).filter(Boolean)))
  const groupMap = new Map<number, string>()
  if (groupIds.length > 0) {
    const { data: groups } = await supabase.from('course_groups').select('id, name').in('id', groupIds)
    ;(groups || []).forEach((g: any) => groupMap.set(Number(g.id), g.name || '未分组'))
  }

  const progressByCourse = new Map<number, any[]>()
  for (const row of progress) {
    const cid = Number(row.course_id)
    if (!progressByCourse.has(cid)) progressByCourse.set(cid, [])
    progressByCourse.get(cid)!.push(row)
  }

  const allLearners = new Set<string>()
  for (const row of progress) {
    if (row.user_id) allLearners.add(row.user_id)
  }

  const statsMap: Record<number, CourseStatItem> = {}
  const lessonStatsMap: Record<number, LessonStatItem[]> = {}
  let totalCompleted = 0

  for (const course of courseList) {
    const cid = Number(course.id)
    const records = progressByCourse.get(cid) || []
    const computed = computeStatsFromProgress(course, records)

    lessonStatsMap[cid] = computed.lessonStats
    totalCompleted += computed.completed_count

    statsMap[cid] = {
      course_id: cid,
      title: course.title || '未命名课程',
      icon: course.icon || '📚',
      status: course.status || 'approved',
      access_level: course.access_level || 'public',
      author_id: course.author_id || null,
      author_name: '我',
      group_id: course.group_id || null,
      group_name: course.group_id ? groupMap.get(Number(course.group_id)) || '未分组' : '未分组',
      total_lessons: computed.total_lessons,
      learner_count: computed.learner_count,
      checkin_count: computed.checkin_count,
      completed_count: computed.completed_count,
      avg_progress: computed.avg_progress,
      last_learned_at: computed.last_learned_at,
    }
  }

  return {
    statsMap,
    lessonStatsMap,
    summary: {
      total_courses: courseList.length,
      total_learners: allLearners.size,
      total_checkins: progress.length,
      total_completed: totalCompleted,
    },
  }
}