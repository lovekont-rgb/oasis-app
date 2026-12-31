import Link from 'next/link'
import styles from './admin.module.css'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import AdminLogoutButton from './AdminLogoutButton'
import AdminMenuAutoClose from './AdminMenuAutoClose'
import { isOwnerEmail } from '@/lib/auth/constants'

export const instant = false

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  const isSuperAdmin = isOwnerEmail(user.email)
  const isAdmin = profile?.role === 'admin'

  if (!isSuperAdmin && !isAdmin) redirect('/login')

  const [
    { count: pendingPortfolios },
    { count: pendingQuestions },
    { count: pendingReplies },
    { count: pendingCourses },
    { count: pendingRevisions },
  ] = await Promise.all([
    supabase.from('portfolios').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('community_questions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('community_question_replies').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('courses').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('course_revisions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ])

  const pendingReviewNoticeCount =
    (pendingPortfolios || 0) +
    (pendingQuestions || 0) +
    (pendingReplies || 0) +
    (pendingCourses || 0) +
    (pendingRevisions || 0)

  return (
    <div className={styles.adminLayout}>
      <AdminMenuAutoClose />

      <script dangerouslySetInnerHTML={{ __html: `
        window.addEventListener('pageshow', function(event) {
          if (event.persisted) window.location.reload();
        });
      `}} />

      <input type="checkbox" id="mobile-menu-toggle" className={styles.menuToggleInput} />

      <aside className={styles.sidebar}>
        <div className={styles.logoArea}>
          <div className={styles.logoMark}>O</div>
          OASIS Admin
          <label htmlFor="mobile-menu-toggle" className={styles.closeMenuBtn}>✕</label>
        </div>

        <div className={styles.menuGroup}>
          <div className={styles.menuTitle}>网站管理</div>
          <Link href="/admin" className={styles.menuItem}>📊 数据概览</Link>
          <Link href="/admin/review" className={styles.menuItem}>🛡️ 内容安全审核</Link>
          <Link href="/admin/site/about" className={styles.menuItem}>🏢 关于我们</Link>
          <Link href="/admin/site/contact" className={styles.menuItem}>✉️ 联系我们</Link>
          <Link href="/admin/site/privacy" className={styles.menuItem}>📜 隐私政策</Link>
          <Link href="/admin/messages" className={styles.menuItem}>💬 留言管理</Link>

          {(isSuperAdmin || isAdmin) && (
            <Link href="/admin/users" className={styles.menuItem}>👥 用户权限管理</Link>
          )}

          <div className={styles.menuTitle}>提示词模块</div>
          <Link href="/admin/prompt-engineering" className={styles.menuItem}>📐 提示词工程配置</Link>
          <Link href="/admin/prompts" className={styles.menuItem}>📝 基础模板管理</Link>
          <Link href="/admin/prompt-library" className={styles.menuItem}>🖼️ 瀑布流提示词库</Link>

          <div className={styles.menuTitle}>核心内容管理</div>
          <Link href="/admin/tools" className={styles.menuItem}>🛠️ 工具矩阵</Link>
          <Link href="/admin/course-groups" className={styles.menuItem}>🗂️ 课程大模块管理</Link>
          <Link href="/admin/courses" className={styles.menuItem}>🎓 课程与资源</Link>
          <Link href="/admin/workflows" className={styles.menuItem}>🧭 组合工作流</Link>
          <Link href="/admin/projects" className={styles.menuItem}>💼 项目实战</Link>
          <Link href="/admin/community" className={styles.menuItem}>🌐 社区管理</Link>

          <div className={styles.menuTitle}>教学与互动管理</div>
          <Link href="/admin/paths" className={styles.menuItem}>🛣️ 学习路径配置</Link>
          <Link href="/admin/project-details" className={styles.menuItem}>📋 项目详情配置</Link>
          <Link href="/admin/portfolio" className={styles.menuItem}>🎨 作品广场管理</Link>
          <Link href="/admin/weekly" className={styles.menuItem}>📰 AI 周刊管理</Link>
          <Link href="/admin/qa" className={styles.menuItem}>🙋 问答互助管理</Link>
          <Link href="/admin/course-stats" className={styles.menuItem}>📊 课程学习统计</Link>
          <Link href="/admin/progress" className={styles.menuItem}>📈 学习进度看板</Link>

          <div className={styles.menuTitle}>个人中心</div>
          <Link href="/dashboard" className={styles.menuItem}>💼 返回创作中心</Link>
          <Link href="/dashboard/settings" className={styles.menuItem}>⚙️ 个人设置</Link>
        </div>

        <Link href="/" className={styles.backBtn}>← 返回网站前台</Link>
      </aside>

      <label
        htmlFor="mobile-menu-toggle"
        className={styles.sidebarOverlay}
        aria-label="关闭菜单"
      />

      <main className={styles.mainContent}>
        <header className={styles.topbar}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <label htmlFor="mobile-menu-toggle" className={styles.hamburgerBtn}>≡</label>
            <div className={styles.topbarTitle}>后台管理系统</div>
          </div>
          <div className={styles.userInfo} style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <Link
              href="/admin/review"
              style={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 100,
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
                textDecoration: 'none',
                fontSize: 13,
              }}
            >
              🔔 待审核
              {pendingReviewNoticeCount > 0 ? (
                <span
                  style={{
                    minWidth: 18,
                    height: 18,
                    padding: '0 5px',
                    borderRadius: 100,
                    background: 'var(--warn)',
                    color: '#05070d',
                    fontSize: 11,
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {pendingReviewNoticeCount > 99 ? '99+' : pendingReviewNoticeCount}
                </span>
              ) : null}
            </Link>
            <span style={{ color: isSuperAdmin ? '#ffd700' : 'var(--cyan)' }}>
              👤 {isSuperAdmin ? '超级管理员' : '普通管理员'}
            </span>
            <AdminLogoutButton />
          </div>
        </header>
        <div className={styles.contentBody}>{children}</div>
      </main>
    </div>
  )
}