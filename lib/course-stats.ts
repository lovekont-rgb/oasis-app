import { createClient } from '@/lib/supabase/server'

export type CourseStatItem = {
  course_id: number
  title: string
  icon: string
  status: string
  access_level: string
  author_id: string | null
  author_name: string
  author_type?: 'official' | 'user'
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
  official_course_count?: number
  user_course_count?: number
  unpublished_course_count?: number
  avg_completion_rate?: number
}

export type LessonStatItem = {
  title: string
  doneCount: number
  rate: number
}

export type SuperAdminUserCourseDetail = {
  user_id: string
  name: string
  email: string
  done_lessons: number
  total_lessons: number
  progress_rate: number
  completed: boolean
  first_learned_at: string | null
  last_learned_at: string | null
}

export type SuperAdminLearnerOverview = {
  user_id: string
  name: string
  email: string
  learned_course_count: number
  completed_course_count: number
  total_checkins: number
  last_learned_at: string | null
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

function computeStatsFromProgress(course: any, records: any[]) {
  const cid = Number(course.id)
  const totalLessons = countLessons(course.chapters || [])

  const userLessons = new Map<string, Set<string>>()
  const lessonUserSets = new Map<string, Set<string>>()
  const userTimes = new Map<string, { first: string | null; last: string | null }>()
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
    const prevTime = userTimes.get(r.user_id) || { first: null, last: null }
    const nextFirst =
      r.created_at && (!prevTime.first || r.created_at < prevTime.first) ? r.created_at : prevTime.first
    const nextLast =
      r.created_at && (!prevTime.last || r.created_at > prevTime.last) ? r.created_at : prevTime.last
    userTimes.set(r.user_id, { first: nextFirst, last: nextLast })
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
    userLessons,
    userTimes,
  }
}

async function loadBase() {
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

  return { courses, groupMap, profileMap, progress, progressByCourse, allLearners }
}

export async function computeCourseStats() {
  const { courses, groupMap, profileMap, progress, progressByCourse, allLearners } = await loadBase()

  const stats: CourseStatItem[] = []
  const statsMap: Record<number, CourseStatItem> = {}
  const lessonStatsMap: Record<number, LessonStatItem[]> = {}

  for (const course of courses) {
    const cid = Number(course.id)
    const records = progressByCourse.get(cid) || []
    const computed = computeStatsFromProgress(course, records)

    const authorProfile = course.author_id ? profileMap.get(course.author_id) : null
    const authorName = course.author_id
      ? authorProfile?.username || authorProfile?.email || '未知用户'
      : '官方'

    const item: CourseStatItem = {
      course_id: cid,
      title: course.title || '未命名课程',
      icon: course.icon || '📚',
      status: course.status || 'approved',
      access_level: course.access_level || 'public',
      author_id: course.author_id || null,
      author_name: authorName,
      author_type: course.author_id ? 'user' : 'official',
      group_id: course.group_id || null,
      group_name: course.group_id ? groupMap.get(Number(course.group_id)) || '未分组' : '未分组',
      total_lessons: computed.total_lessons,
      learner_count: computed.learner_count,
      checkin_count: computed.checkin_count,
      completed_count: computed.completed_count,
      avg_progress: computed.avg_progress,
      last_learned_at: computed.last_learned_at,
    }

    stats.push(item)
    statsMap[cid] = item
    lessonStatsMap[cid] = computed.lessonStats
  }

  stats.sort((a, b) => {
    if (b.learner_count !== a.learner_count) return b.learner_count - a.learner_count
    if (b.checkin_count !== a.checkin_count) return b.checkin_count - a.checkin_count
    return b.course_id - a.course_id
  })

  const summary: CourseStatsSummary = {
    approved_course_count: stats.filter((s) => s.status === 'approved').length,
    total_course_count: stats.length,
    total_learners: allLearners.size,
    total_checkins: progress.length,
    total_completed: stats.reduce((sum, s) => sum + s.completed_count, 0),
    official_course_count: stats.filter((s) => !s.author_id).length,
    user_course_count: stats.filter((s) => !!s.author_id).length,
    unpublished_course_count: stats.filter((s) => s.status !== 'approved').length,
  }

  return { stats, statsMap, summary, lessonStatsMap }
}

export async function computeSuperAdminCourseStats() {
  const { courses, groupMap, profileMap, progress, progressByCourse, allLearners } = await loadBase()

  const stats: CourseStatItem[] = []
  const statsMap: Record<number, CourseStatItem> = {}
  const lessonStatsMap: Record<number, LessonStatItem[]> = {}
  const userDetailsByCourse: Record<number, SuperAdminUserCourseDetail[]> = {}

  const learnerCourseMap = new Map<
    string,
    { learnedCourses: Set<number>; completedCourses: Set<number>; checkins: number; lastLearnedAt: string | null }
  >()

  for (const course of courses) {
    const cid = Number(course.id)
    const records = progressByCourse.get(cid) || []
    const computed = computeStatsFromProgress(course, records)

    const authorProfile = course.author_id ? profileMap.get(course.author_id) : null
    const authorName = course.author_id
      ? authorProfile?.username || authorProfile?.email || '未知用户'
      : '官方'

    const item: CourseStatItem = {
      course_id: cid,
      title: course.title || '未命名课程',
      icon: course.icon || '📚',
      status: course.status || 'approved',
      access_level: course.access_level || 'public',
      author_id: course.author_id || null,
      author_name: authorName,
      author_type: course.author_id ? 'user' : 'official',
      group_id: course.group_id || null,
      group_name: course.group_id ? groupMap.get(Number(course.group_id)) || '未分组' : '未分组',
      total_lessons: computed.total_lessons,
      learner_count: computed.learner_count,
      checkin_count: computed.checkin_count,
      completed_count: computed.completed_count,
      avg_progress: computed.avg_progress,
      last_learned_at: computed.last_learned_at,
    }

    stats.push(item)
    statsMap[cid] = item
    lessonStatsMap[cid] = computed.lessonStats

    const details: SuperAdminUserCourseDetail[] = []
    computed.userLessons.forEach((lessonSet, userId) => {
      const p = profileMap.get(userId)
      const done = lessonSet.size
      const total = computed.total_lessons
      const times = computed.userTimes.get(userId) || { first: null, last: null }
      const completed = total > 0 && done >= total
      details.push({
        user_id: userId,
        name: p?.username || p?.email || `用户_${userId.slice(0, 8)}`,
        email: p?.email || '',
        done_lessons: done,
        total_lessons: total,
        progress_rate: total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0,
        completed,
        first_learned_at: times.first,
        last_learned_at: times.last,
      })
    })
    details.sort((a, b) => b.done_lessons - a.done_lessons || b.progress_rate - a.progress_rate)
    userDetailsByCourse[cid] = details

    // 汇总学员总览
    computed.userLessons.forEach((lessonSet, userId) => {
      const prev = learnerCourseMap.get(userId) || {
        learnedCourses: new Set<number>(),
        completedCourses: new Set<number>(),
        checkins: 0,
        lastLearnedAt: null,
      }
      prev.learnedCourses.add(cid)
      if (computed.total_lessons > 0 && lessonSet.size >= computed.total_lessons) {
        prev.completedCourses.add(cid)
      }
      const userRecords = records.filter((r: any) => r.user_id === userId)
      prev.checkins += userRecords.length
      const times = computed.userTimes.get(userId)
      if (times?.last && (!prev.lastLearnedAt || times.last > prev.lastLearnedAt)) {
        prev.lastLearnedAt = times.last
      }
      learnerCourseMap.set(userId, prev)
    })
  }

  stats.sort((a, b) => {
    if (b.learner_count !== a.learner_count) return b.learner_count - a.learner_count
    if (b.checkin_count !== a.checkin_count) return b.checkin_count - a.checkin_count
    return b.course_id - a.course_id
  })

  const learnerOverview: SuperAdminLearnerOverview[] = []
  learnerCourseMap.forEach((info, userId) => {
    const p = profileMap.get(userId)
    learnerOverview.push({
      user_id: userId,
      name: p?.username || p?.email || `用户_${userId.slice(0, 8)}`,
      email: p?.email || '',
      learned_course_count: info.learnedCourses.size,
      completed_course_count: info.completedCourses.size,
      total_checkins: info.checkins,
      last_learned_at: info.lastLearnedAt,
    })
  })
  learnerOverview.sort((a, b) => b.completed_course_count - a.completed_course_count || b.total_checkins - a.total_checkins)

  const totalLearnerLessonPairs = stats.reduce((sum, s) => sum + s.learner_count, 0)
  const totalCompleted = stats.reduce((sum, s) => sum + s.completed_count, 0)
  const avgCompletionRate =
    totalLearnerLessonPairs > 0 ? Math.round((totalCompleted / totalLearnerLessonPairs) * 100) : 0

  const summary: CourseStatsSummary = {
    approved_course_count: stats.filter((s) => s.status === 'approved').length,
    total_course_count: stats.length,
    total_learners: allLearners.size,
    total_checkins: progress.length,
    total_completed: totalCompleted,
    official_course_count: stats.filter((s) => !s.author_id).length,
    user_course_count: stats.filter((s) => !!s.author_id).length,
    unpublished_course_count: stats.filter((s) => s.status !== 'approved').length,
    avg_completion_rate: avgCompletionRate,
  }

  return {
    stats,
    statsMap,
    summary,
    lessonStatsMap,
    userDetailsByCourse,
    learnerOverview,
  }
}

// ===== 普通作者自己的课程统计 =====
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
  const progress = await fetchAllRows(
    supabase,
    'learning_progress',
    'id, user_id, course_id, lesson_title, created_at'
  ).then((rows: any[]) => rows.filter((r) => courseIds.includes(Number(r.course_id))))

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
      author_type: 'user',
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