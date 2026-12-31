import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import DashboardMenuAutoClose from './DashboardMenuAutoClose'
import styles from './dashboard.module.css'

export const instant = false

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('avatar_url, username').eq('id', user.id).single()
  const displayName = profile?.username || user.email?.split('@')[0] || '用户'
  const avatarLetter = displayName.charAt(0).toUpperCase()

  return (
    <div className={styles.dashboardLayout}>
      <DashboardMenuAutoClose />

      <script dangerouslySetInnerHTML={{ __html: `
        window.addEventListener('pageshow', function(event) {
          if (event.persisted) window.location.reload();
        });
      `}} />

      <input
        type="checkbox"
        id="dash-menu-toggle"
        className={styles.menuToggleInput}
      />

      <aside className={styles.sidebar}>
        <div style={{ fontFamily: 'Syne, sans-serif', fontSize: '20px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '32px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: 'linear-gradient(135deg, var(--cyan), var(--violet))', display: 'grid', placeItems: 'center', fontSize: '14px', color: '#05070d', fontWeight: 900 }}>O</div>
          个人创作中心
          <label htmlFor="dash-menu-toggle" className="dash-close-btn">✕</label>
        </div>

        <div className={styles.userProfile}>
          <div className={styles.avatar} style={{ overflow: 'hidden' }}>
            {profile?.avatar_url ? (
              <Image src={profile.avatar_url} alt="avatar" width={80} height={80} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              avatarLetter
            )}
          </div>
          <div className={styles.email}>{displayName}</div>
          <div className={styles.roleBadge}>学习者 / 创作者</div>
        </div>

        <nav className={styles.navMenu}>
          <Link href="/dashboard" className={styles.menuItem}>📊 概览</Link>
          <Link href="/dashboard/learning" className={styles.menuItem}>🎓 我的学习</Link>
          <Link href="/dashboard/advanced" className={styles.menuItem}>🔓 进阶课权限</Link>
          <Link href="/dashboard/courses" className={styles.menuItem}>📚 我的课程</Link>
          <Link href="/dashboard/portfolio" className={styles.menuItem}>🎨 我的作品</Link>
          <Link href="/dashboard/qa" className={styles.menuItem}>💬 我的问答</Link>
          <Link href="/dashboard/collections" className={styles.menuItem}>⭐ 我的收藏</Link>
          <Link href="/dashboard/settings" className={styles.menuItem}>⚙️ 个人设置</Link>
        </nav>

        <Link href="/" className={styles.backBtn}>← 返回网站首页</Link>
      </aside>

      <label
        htmlFor="dash-menu-toggle"
        className={styles.sidebarOverlay}
        aria-label="关闭菜单"
      />

      <main className={styles.mainContent}>
        <div className="dash-mobile-header">
          <label htmlFor="dash-menu-toggle" className="dash-hamburger-btn">≡</label>
          <span style={{ fontWeight: 'bold' }}>个人中心</span>
        </div>
        {children}
      </main>

      <style dangerouslySetInnerHTML={{__html: `
        .dash-mobile-header { display: none; }
        .dash-close-btn { display: none; cursor: pointer; margin-left: auto; }
        .dash-hamburger-btn { cursor: pointer; font-size: 22px; }

        @media (max-width: 900px) {
          .dash-mobile-header {
            display: flex;
            align-items: center;
            gap: 16px;
            padding: 16px 20px;
            border-bottom: 1px solid var(--border-subtle);
            margin-bottom: 20px;
          }
          .dash-close-btn {
            display: inline-block;
          }
        }
      `}} />
    </div>
  )
}