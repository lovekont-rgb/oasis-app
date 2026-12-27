'use client'

import Image from 'next/image'
import { isOwnerEmail } from '@/lib/auth/constants'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect, useRef, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase/client'
import ThemeToggle from './ThemeToggle'
import NotificationBell from './NotificationBell'

type HotItem = {
  id: string
  href: string
  title: string
  subtitle: string
  badge: string
  coverUrl?: string | null
  icon?: string
}

const DEFAULT_HOT_TAGS = [
  'ChatGPT',
  'Midjourney',
  '即梦 AI',
  '剪映',
  'Kimi',
  'Vibe Coding',
  'AIGC',
  '作品集',
  '提示词',
  '组合工作流',
  '项目实战',
  '设计规范',
  'AI工具',
  '短视频',
  '电商主图',
  'Logo设计',
]

export default function Navbar({
  initialUser,
  userRole,
  avatarUrl,
  initialUsername,
}: {
  initialUser: any
  userRole?: string
  avatarUrl?: string | null
  initialUsername?: string | null
}) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [user, setUser] = useState<any>(initialUser)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)

  const dropdownRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const hotSectionRef = useRef<HTMLDivElement>(null)

  const [query, setQuery] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [hotTags, setHotTags] = useState<string[]>([])
  const [recentHotItems, setRecentHotItems] = useState<HotItem[]>([])
  const [loadingHot, setLoadingHot] = useState(false)

  const hasQuery = query.trim().length > 0

  useEffect(() => {
    try {
      const savedHistory = JSON.parse(localStorage.getItem('oasis_search_history') || '[]')
      if (Array.isArray(savedHistory)) setHistory(savedHistory.slice(0, 5))
    } catch {
      setHistory([])
    }
  }, [])

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
    })

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setIsDropdownOpen(false)
      }
    }

    document.addEventListener('click', handleClickOutside)
    return () => {
      subscription.unsubscribe()
      document.removeEventListener('click', handleClickOutside)
    }
  }, [supabase])

  useEffect(() => {
    setIsDropdownOpen(false)
    setIsSearchOpen(false)
    setIsMobileMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!isSearchOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSearchOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus()
    }, 60)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = prevOverflow
      window.clearTimeout(timer)
    }
  }, [isSearchOpen])

  const loadSearchModalData = async () => {
    if (loadingHot) return
    setLoadingHot(true)

    try {
      const [
        promptRes,
        toolRes,
        portfolioRes,
        courseRes,
        profileRes,
        workflowRes,
        projectRes,
      ] = await Promise.all([
        supabase.from('prompt_library').select('tags').not('tags', 'is', null).limit(300),
        supabase.from('tools').select('tags').not('tags', 'is', null).limit(200),
        supabase.from('portfolios').select('tags').not('tags', 'is', null).eq('status', 'approved').limit(200),
        supabase.from('courses').select('chips').not('chips', 'is', null).eq('status', 'approved').limit(200),
        supabase.from('profiles').select('skills').not('skills', 'is', null).limit(200),
        supabase.from('workflows').select('tags').eq('status', 'published').limit(200),
        supabase.from('project_items').select('chips').not('chips', 'is', null).limit(200),
      ])

      const counts: Record<string, number> = {}
      const addTags = (rows: any[] | null, field: string) => {
        rows?.forEach((row) => {
          const arr = row?.[field]
          if (!Array.isArray(arr)) return
          arr.forEach((t: string) => {
            const clean = String(t || '').trim()
            if (!clean) return
            counts[clean] = (counts[clean] || 0) + 1
          })
        })
      }

      addTags(promptRes.data, 'tags')
      addTags(toolRes.data, 'tags')
      addTags(portfolioRes.data, 'tags')
      addTags(courseRes.data, 'chips')
      addTags(profileRes.data, 'skills')
      addTags(workflowRes.data, 'tags')
      addTags(projectRes.data, 'chips')

      const sortedDbTags = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .map(([tag]) => tag)

      const mergedTags: string[] = []
      const seen = new Set<string>()
      for (const t of [...DEFAULT_HOT_TAGS, ...sortedDbTags]) {
        const key = t.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        mergedTags.push(t)
        if (mergedTags.length >= 24) break
      }
      setHotTags(mergedTags)

      const [
        { data: workflows },
        { data: courses },
        { data: portfolios },
        { data: tools },
      ] = await Promise.all([
        supabase
          .from('workflows')
          .select('id, title, summary, difficulty, estimated_time, cover_icon')
          .eq('status', 'published')
          .order('sort_order', { ascending: true })
          .limit(4),
        supabase
          .from('courses')
          .select('id, title, description, icon, chips, access_level')
          .eq('status', 'approved')
          .order('approved_at', { ascending: false })
          .limit(4),
        supabase
          .from('portfolios')
          .select('id, title, content, cover_url, category, likes_count, collects_count')
          .eq('status', 'approved')
          .eq('is_public', true)
          .order('approved_at', { ascending: false })
          .limit(4),
        supabase
          .from('tools')
          .select('id, name, description, category, tags')
          .order('created_at', { ascending: false })
          .limit(4),
      ])

      const items: HotItem[] = []

      if (portfolios?.[0]) {
        const p = portfolios[0]
        items.push({
          id: `portfolio-${p.id}`,
          href: `/portfolio/${p.id}`,
          title: p.title,
          subtitle: p.likes_count ? `${p.likes_count} 人点赞` : (p.category || '作品广场精选'),
          badge: '作品',
          coverUrl: p.cover_url,
          icon: '🎨',
        })
      }

      if (courses?.[0]) {
        const c = courses[0]
        items.push({
          id: `course-${c.id}`,
          href: `/modules/${c.id}`,
          title: c.title,
          subtitle: c.chips?.[0] ? `# ${c.chips[0]}` : '热门课程',
          badge: '课程',
          icon: c.icon || '🎓',
        })
      }

      if (workflows?.[0]) {
        const w = workflows[0]
        items.push({
          id: `workflow-${w.id}`,
          href: `/workflows/${w.id}`,
          title: w.title,
          subtitle: `${w.difficulty || '入门'} · ${w.estimated_time || '实战流程'}`,
          badge: '工作流',
          icon: w.cover_icon || '🧭',
        })
      }

      if (tools?.[0]) {
        const t = tools[0]
        items.push({
          id: `tool-${t.id}`,
          href: `/tools/${t.id}`,
          title: t.name,
          subtitle: t.category ? '工具矩阵精选' : (t.description || 'AI 工具'),
          badge: '工具',
          icon: '🛠️',
        })
      }

      const fallbacks: HotItem[] = [
        ...(portfolios || []).slice(1).map((p: any) => ({
          id: `portfolio-${p.id}`,
          href: `/portfolio/${p.id}`,
          title: p.title,
          subtitle: p.likes_count ? `${p.likes_count} 人点赞` : (p.category || '作品广场精选'),
          badge: '作品',
          coverUrl: p.cover_url,
          icon: '🎨',
        })),
        ...(courses || []).slice(1).map((c: any) => ({
          id: `course-${c.id}`,
          href: `/modules/${c.id}`,
          title: c.title,
          subtitle: c.chips?.[0] ? `# ${c.chips[0]}` : '热门课程',
          badge: '课程',
          icon: c.icon || '🎓',
        })),
        ...(workflows || []).slice(1).map((w: any) => ({
          id: `workflow-${w.id}`,
          href: `/workflows/${w.id}`,
          title: w.title,
          subtitle: `${w.difficulty || '入门'} · ${w.estimated_time || '实战流程'}`,
          badge: '工作流',
          icon: w.cover_icon || '🧭',
        })),
        ...(tools || []).slice(1).map((t: any) => ({
          id: `tool-${t.id}`,
          href: `/tools/${t.id}`,
          title: t.name,
          subtitle: '工具矩阵精选',
          badge: '工具',
          icon: '🛠️',
        })),
      ]

      for (const f of fallbacks) {
        if (items.length >= 4) break
        if (!items.some(x => x.id === f.id)) items.push(f)
      }

      setRecentHotItems(items.slice(0, 4))
    } catch {
      // 忽略拉取异常，保持默认展示
    } finally {
      setLoadingHot(false)
    }
  }

  const openSearchModal = () => {
    setIsSearchOpen(true)
    setQuery('')
    loadSearchModalData()
  }

  const handleLogout = () => {
    setIsDropdownOpen(false)
    setUser(null)
    localStorage.removeItem('oasis_role')
    supabase.auth.signOut().catch(console.error)
    window.location.replace('/login')
  }

  const saveHistory = (term: string) => {
    const clean = term.trim()
    if (!clean) return
    const newHistory = [clean, ...history.filter(h => h !== clean)].slice(0, 5)
    setHistory(newHistory)
    try {
      localStorage.setItem('oasis_search_history', JSON.stringify(newHistory))
    } catch {
      // 忽略本地存储异常
    }
  }

  const handleSearchSubmit = (e: React.FormEvent, searchTerm?: string) => {
    e.preventDefault()
    const term = (searchTerm ?? query).trim()
    if (!term) return

    saveHistory(term)
    setIsSearchOpen(false)
    setIsMobileMenuOpen(false)
    setQuery('')
    router.push(`/search?q=${encodeURIComponent(term)}`)
  }

  const goTo = (href: string) => {
    setIsSearchOpen(false)
    router.push(href)
  }

  const displayTags = useMemo(() => {
    const base = hotTags.length > 0 ? hotTags : DEFAULT_HOT_TAGS
    if (!hasQuery) return base
    const q = query.trim().toLowerCase()
    const matched = base.filter(t => t.toLowerCase().includes(q))
    return matched.length > 0 ? matched : base
  }, [hotTags, hasQuery, query])

  const links = [
    { name: '首页', href: '/' },
    { name: '学习路径', href: '/paths' },
    { name: '课程模块', href: '/modules' },
    { name: '工具矩阵', href: '/tools' },
    { name: '提示词工程', href: '/prompts' },
    { name: '项目实战', href: '/projects' },
    { name: '社区', href: '/community' },
  ]

  const displayName = initialUsername || user?.email?.split('@')[0] || 'U'
  const avatarLetter = displayName.charAt(0).toUpperCase()
  const isSuperOrAdmin = isOwnerEmail(user?.email) || userRole === 'admin'

  return (
    <>
      <header
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 9999,
          background: 'var(--nav-bg)',
          backdropFilter: 'blur(20px)',
          borderBottom: '1px solid var(--border-subtle)',
          transition: 'all 0.3s',
        }}
      >
        <div className="nav-container" style={{ position: 'relative' }}>
          <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '12px', zIndex: 2 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                background: 'linear-gradient(135deg, var(--violet), var(--cyan))',
                display: 'grid',
                placeItems: 'center',
                color: '#fff',
                fontWeight: 900,
                fontSize: 14,
                boxShadow: '0 0 20px rgba(0, 212, 255, 0.3)',
              }}
            >
              O
            </div>
            <span
              style={{
                fontFamily: 'Syne, sans-serif',
                fontWeight: 800,
                fontSize: 20,
                letterSpacing: '0.04em',
                color: 'var(--text-primary)',
              }}
            >
              OASIS
            </span>
          </Link>

          <nav
            className="desktop-nav"
            style={{
              position: 'absolute',
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              gap: '24px',
              fontSize: 14,
              fontWeight: 500,
              zIndex: 1,
            }}
          >
            {links.map(link => (
              <Link
                key={link.href}
                href={link.href}
                style={{
                  color: pathname === link.href ? 'var(--text-primary)' : 'var(--text-secondary)',
                  position: 'relative',
                  transition: '0.2s',
                  whiteSpace: 'nowrap',
                }}
              >
                {link.name}
                {pathname === link.href && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: -6,
                      left: 0,
                      right: 0,
                      height: 2,
                      background: 'var(--cyan)',
                      boxShadow: '0 0 8px var(--cyan)',
                    }}
                  />
                )}
              </Link>
            ))}
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', zIndex: 2 }}>
            <button
              onClick={openSearchModal}
              style={{
                background: 'none',
                border: 'none',
                color: isSearchOpen ? 'var(--cyan)' : 'var(--text-secondary)',
                fontSize: '14px',
                cursor: 'pointer',
                fontWeight: 500,
                transition: '0.3s',
              }}
            >
              搜索
            </button>

            <ThemeToggle />
            {user && <NotificationBell />}

            {user ? (
              <div style={{ position: 'relative' }} ref={dropdownRef}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setIsDropdownOpen(!isDropdownOpen)
                  }}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, var(--violet), var(--cyan))',
                    border: '2px solid var(--border-subtle)',
                    color: '#fff',
                    fontWeight: 'bold',
                    fontSize: '16px',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                    transition: '0.3s',
                    boxShadow: isDropdownOpen ? '0 0 15px rgba(0, 212, 255, 0.4)' : 'none',
                    padding: 0,
                    overflow: 'hidden',
                  }}
                >
                  {avatarUrl ? (
                    <Image
                      src={avatarUrl}
                      alt="avatar"
                      width={36}
                      height={36}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    avatarLetter
                  )}
                </button>

                {isDropdownOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '48px',
                      right: 0,
                      width: '220px',
                      background: 'var(--surface-card)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '12px',
                      padding: '8px',
                      backdropFilter: 'blur(20px)',
                      boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      zIndex: 10000,
                    }}
                  >
                    <div style={{ padding: '8px 12px', borderBottom: '1px dashed var(--border-subtle)', marginBottom: '4px' }}>
                      <p style={{ fontSize: '12px', color: 'var(--text-dim)', margin: 0 }}>{displayName}</p>
                      <p
                        style={{
                          fontSize: '12px',
                          color: 'var(--text-primary)',
                          margin: 0,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {user.email}
                      </p>
                    </div>
                    <Link
                      href="/dashboard"
                      className="dropdown-item"
                      style={{ padding: '10px 12px', fontSize: '14px', color: 'var(--text-secondary)', textDecoration: 'none', borderRadius: '6px' }}
                    >
                      个人创作中心
                    </Link>
                    <Link
                      href="/notifications"
                      className="dropdown-item"
                      style={{ padding: '10px 12px', fontSize: '14px', color: 'var(--text-secondary)', textDecoration: 'none', borderRadius: '6px' }}
                    >
                      消息中心
                    </Link>
                    {isSuperOrAdmin && (
                      <Link
                        href="/admin"
                        className="dropdown-item"
                        style={{
                          padding: '10px 12px',
                          fontSize: '14px',
                          color: '#ffd700',
                          textDecoration: 'none',
                          borderRadius: '6px',
                          background: 'rgba(255, 215, 0, 0.05)',
                        }}
                      >
                        后台管理系统
                      </Link>
                    )}
                    <button
                      onClick={handleLogout}
                      className="dropdown-item"
                      style={{
                        padding: '10px 12px',
                        fontSize: '14px',
                        color: '#ff4444',
                        background: 'transparent',
                        border: 'none',
                        borderRadius: '6px',
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      退出登录
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="desktop-nav" style={{ display: 'flex', alignItems: 'center', gap: '12px', marginLeft: '8px' }}>
                <Link
                  href="/register"
                  style={{ color: 'var(--text-secondary)', fontSize: '14px', textDecoration: 'none', fontWeight: 500, transition: '0.3s' }}
                >
                  注册
                </Link>
                <Link
                  href="/login"
                  style={{
                    padding: '6px 16px',
                    borderRadius: '100px',
                    border: '1px solid var(--cyan)',
                    color: 'var(--cyan)',
                    fontSize: '14px',
                    textDecoration: 'none',
                    fontWeight: 'bold',
                    transition: '0.3s',
                  }}
                >
                  登录
                </Link>
              </div>
            )}

            <button
              className="mobile-menu-btn"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              style={{
                display: 'none',
                background: 'transparent',
                border: 'none',
                color: 'var(--text-primary)',
                fontSize: '24px',
                cursor: 'pointer',
              }}
            >
              {isMobileMenuOpen ? '✕' : '≡'}
            </button>
          </div>

          {isMobileMenuOpen && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                background: 'var(--nav-bg)',
                backdropFilter: 'blur(20px)',
                borderBottom: '1px solid var(--border-subtle)',
                boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
                display: 'flex',
                flexDirection: 'column',
                padding: '24px',
                maxHeight: 'calc(100vh - 72px)',
                overflowY: 'auto',
                animation: 'fadeInDown 0.3s ease',
              }}
            >
              <nav style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
                {links.map(link => (
                  <Link
                    key={link.href}
                    href={link.href}
                    style={{
                      fontSize: '16px',
                      fontWeight: pathname === link.href ? 'bold' : 'normal',
                      color: pathname === link.href ? 'var(--cyan)' : 'var(--text-primary)',
                    }}
                  >
                    {link.name}
                  </Link>
                ))}
              </nav>

              {!user && (
                <div
                  style={{
                    display: 'flex',
                    gap: '16px',
                    marginTop: '16px',
                    paddingTop: '16px',
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  <Link
                    href="/login"
                    style={{
                      flex: 1,
                      padding: '12px',
                      textAlign: 'center',
                      background: 'var(--cyan)',
                      color: '#05070d',
                      borderRadius: '100px',
                      fontWeight: 'bold',
                      textDecoration: 'none',
                    }}
                  >
                    登录
                  </Link>
                  <Link
                    href="/register"
                    style={{
                      flex: 1,
                      padding: '12px',
                      textAlign: 'center',
                      border: '1px solid var(--cyan)',
                      color: 'var(--cyan)',
                      borderRadius: '100px',
                      fontWeight: 'bold',
                      textDecoration: 'none',
                    }}
                  >
                    注册
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>

        <style
          dangerouslySetInnerHTML={{
            __html: `
              @keyframes fadeInDown { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
              .dropdown-item:hover { background: rgba(0, 212, 255, 0.1) !important; }
              @media (max-width: 900px) {
                .desktop-nav { display: none !important; }
                .mobile-menu-btn { display: block !important; }
              }
            `,
          }}
        />
      </header>

      {isSearchOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setIsSearchOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 10050,
              background: 'rgba(5, 7, 13, 0.45)',
              backdropFilter: 'blur(6px)',
              WebkitBackdropFilter: 'blur(6px)',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'center',
              padding: '72px 24px 40px',
              overflowY: 'auto',
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '1080px',
                background: 'linear-gradient(180deg, rgba(16, 20, 34, 0.68), rgba(9, 11, 20, 0.76))',
                backdropFilter: 'blur(22px) saturate(140%)',
                WebkitBackdropFilter: 'blur(22px) saturate(140%)',
                border: '1px solid rgba(0, 212, 255, 0.28)',
                borderRadius: '20px',
                padding: '36px 40px 42px',
                boxShadow: '0 24px 80px rgba(0, 0, 0, 0.55), 0 0 40px rgba(0, 212, 255, 0.12)',
                position: 'relative',
              }}
            >
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                aria-label="关闭搜索"
                style={{
                  position: 'absolute',
                  top: '22px',
                  right: '26px',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-dim)',
                  fontSize: '24px',
                  lineHeight: 1,
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>

              <h2
                style={{
                  fontSize: '28px',
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                  margin: '0 0 24px 0',
                  letterSpacing: '0.02em',
                }}
              >
                搜索
              </h2>

              <form
                onSubmit={(e) => handleSearchSubmit(e)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0',
                  background: 'rgba(7, 9, 18, 0.62)',
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  marginBottom: '24px',
                  boxShadow: '0 0 0 1px rgba(0, 212, 255, 0.08)',
                }}
              >
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="请输入搜索关键词"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '16px 20px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '16px',
                    outline: 'none',
                  }}
                />

                <button
                  type="button"
                  onClick={() => {
                    hotSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--cyan)',
                    fontSize: '13px',
                    fontWeight: 600,
                    padding: '0 14px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  🔥 热搜榜
                </button>

                <button
                  type="submit"
                  style={{
                    padding: '0 28px',
                    alignSelf: 'stretch',
                    minHeight: '54px',
                    border: 'none',
                    background: 'linear-gradient(135deg, var(--cyan), var(--violet))',
                    color: '#05070d',
                    fontWeight: 800,
                    fontSize: '15px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span>⌕</span>
                  <span>搜索</span>
                </button>
              </form>

              {history.length > 0 && !hasQuery && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    flexWrap: 'wrap',
                    marginBottom: '18px',
                  }}
                >
                  <span style={{ fontSize: '12px', color: 'var(--text-dim)' }}>最近搜索：</span>
                  {history.map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => handleSearchSubmit(new Event('submit') as any, h)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '100px',
                        border: '1px solid var(--border-subtle)',
                        background: 'rgba(255,255,255,0.05)',
                        color: 'var(--text-secondary)',
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      {h}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setHistory([])
                      try {
                        localStorage.removeItem('oasis_search_history')
                      } catch {}
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-dim)',
                      fontSize: '12px',
                      cursor: 'pointer',
                      textDecoration: 'underline',
                    }}
                  >
                    清空
                  </button>
                </div>
              )}

              <div
                ref={hotSectionRef}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '10px',
                  marginBottom: '32px',
                }}
              >
                {displayTags.slice(0, 16).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleSearchSubmit(new Event('submit') as any, tag)}
                    style={{
                      padding: '9px 16px',
                      borderRadius: '10px',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      background: 'rgba(255, 255, 255, 0.05)',
                      color: 'var(--text-secondary)',
                      fontSize: '13px',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'var(--cyan)'
                      e.currentTarget.style.color = 'var(--text-primary)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)'
                      e.currentTarget.style.color = 'var(--text-secondary)'
                    }}
                  >
                    {tag}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => goTo('/tools')}
                  style={{
                    padding: '9px 16px',
                    borderRadius: '10px',
                    border: '1px solid rgba(139, 92, 246, 0.45)',
                    background: 'rgba(139, 92, 246, 0.16)',
                    color: 'var(--violet)',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  🔥 热门！实用的 300+ AI 工具
                </button>

                <button
                  type="button"
                  onClick={() => goTo('/modules')}
                  style={{
                    padding: '9px 16px',
                    borderRadius: '10px',
                    border: '1px solid rgba(0, 212, 255, 0.45)',
                    background: 'rgba(0, 212, 255, 0.14)',
                    color: 'var(--cyan)',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  🏆 2026 最新 AI 好课
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
                <h3
                  style={{
                    fontSize: '20px',
                    fontWeight: 800,
                    color: 'var(--text-primary)',
                    margin: 0,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  近期热门
                  <button
                    type="button"
                    onClick={() => goTo('/search')}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '8px',
                      border: '1px solid rgba(0, 212, 255, 0.35)',
                      background: 'rgba(0, 212, 255, 0.12)',
                      color: 'var(--cyan)',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    查看榜单
                  </button>
                </h3>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                  gap: '18px',
                }}
              >
                {(recentHotItems.length > 0 ? recentHotItems : [
                  {
                    id: 'fallback-1',
                    href: '/workflows',
                    title: '用 ChatGPT + 即梦 AI + 剪映做一条 60 秒短视频',
                    subtitle: '入门 · 约 90 分钟',
                    badge: '工作流',
                    icon: '🎬',
                  },
                  {
                    id: 'fallback-2',
                    href: '/modules',
                    title: 'AIGC 实战课程模块',
                    subtitle: '系统学习 AI 创作',
                    badge: '课程',
                    icon: '🎓',
                  },
                  {
                    id: 'fallback-3',
                    href: '/tools',
                    title: 'AI 工具矩阵',
                    subtitle: '300+ 实用工具导航',
                    badge: '工具',
                    icon: '🛠️',
                  },
                  {
                    id: 'fallback-4',
                    href: '/portfolio',
                    title: '作品广场精选',
                    subtitle: '查看学员实战作品',
                    badge: '作品',
                    icon: '🎨',
                  },
                ]).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goTo(item.href)}
                    style={{
                      textAlign: 'left',
                      padding: 0,
                      background: 'rgba(18, 22, 38, 0.68)',
                      backdropFilter: 'blur(10px)',
                      WebkitBackdropFilter: 'blur(10px)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: '14px',
                      overflow: 'hidden',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      transition: 'transform 0.2s, border-color 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'var(--cyan)'
                      e.currentTarget.style.transform = 'translateY(-2px)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)'
                      e.currentTarget.style.transform = 'translateY(0)'
                    }}
                  >
                    <div
                      style={{
                        position: 'relative',
                        width: '100%',
                        aspectRatio: '16 / 10',
                        background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.35), rgba(139, 92, 246, 0.35))',
                        display: 'grid',
                        placeItems: 'center',
                        overflow: 'hidden',
                      }}
                    >
                      {item.coverUrl ? (
                        <img
                          src={item.coverUrl}
                          alt={item.title}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <span style={{ fontSize: '44px' }}>{item.icon || '✨'}</span>
                      )}
                      <span
                        style={{
                          position: 'absolute',
                          top: '10px',
                          left: '10px',
                          padding: '3px 8px',
                          borderRadius: '100px',
                          background: 'rgba(5, 7, 13, 0.78)',
                          border: '1px solid rgba(0, 212, 255, 0.35)',
                          color: 'var(--cyan)',
                          fontSize: '11px',
                          fontWeight: 700,
                        }}
                      >
                        {item.badge}
                      </span>
                    </div>

                    <div style={{ padding: '14px 14px 16px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div
                        style={{
                          fontSize: '14px',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          lineHeight: 1.45,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {item.title}
                      </div>
                      <div
                        style={{
                          fontSize: '12px',
                          color: 'var(--text-dim)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}