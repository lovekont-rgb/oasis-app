'use client'

import { isOwnerEmail } from '@/lib/auth/constants'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import ThemeToggle from './ThemeToggle'
import NotificationBell from './NotificationBell'

export default function Navbar({ initialUser, userRole, avatarUrl, initialUsername }: { initialUser: any, userRole?: string, avatarUrl?: string | null, initialUsername?: string | null }) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [user, setUser] = useState<any>(initialUser)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  
  const dropdownRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLDivElement>(null)
  const searchBtnRef = useRef<HTMLButtonElement>(null)

  const [query, setQuery] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [allTags, setAllTags] = useState<string[]>([])
  const [suggestions, setSuggestions] = useState<string[]>([])

  const hasQuery = query.trim().length > 0

  useEffect(() => {
    const savedHistory = JSON.parse(localStorage.getItem('oasis_search_history') || '[]')
    setHistory(savedHistory)

    const fetchTags = async () => {
      const [{ data: prompts }, { data: tools }, { data: portfolios }] = await Promise.all([
        supabase.from('prompt_library').select('tags').not('tags', 'is', null).limit(200),
        supabase.from('tools').select('tags').not('tags', 'is', null).limit(100),
        supabase.from('portfolios').select('tags').not('tags', 'is', null).eq('status', 'approved').limit(100)
      ])
      const tagSet = new Set<string>()
      const extractTags = (data: any[]) => data?.forEach(d => d.tags?.forEach((t: string) => tagSet.add(t)))
      extractTags(prompts || []); extractTags(tools || []); extractTags(portfolios || [])
      setAllTags(Array.from(tagSet))
    }
    fetchTags()
  }, [supabase])

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
    })

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node
      
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setIsDropdownOpen(false)
      }
      
      if (searchRef.current && !searchRef.current.contains(target)) {
        if (searchBtnRef.current && !searchBtnRef.current.contains(target)) {
          setIsSearchOpen(false)
        }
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

  const handleLogout = () => {
    setIsDropdownOpen(false)
    setUser(null)
    localStorage.removeItem('oasis_role')
    supabase.auth.signOut().catch(console.error)
    window.location.replace('/login')
  }

  const handleSearchSubmit = (e: React.FormEvent, searchTerm: string) => {
    e.preventDefault()
    if (!searchTerm.trim()) return
    
    const newHistory = [searchTerm, ...history.filter(h => h !== searchTerm)].slice(0, 5)
    setHistory(newHistory)
    localStorage.setItem('oasis_search_history', JSON.stringify(newHistory))
    
    setIsSearchOpen(false)
    setIsMobileMenuOpen(false) // 手机端搜索后收起菜单
    setQuery('')
    router.push(`/search?q=${encodeURIComponent(searchTerm)}`)
  }

  const handleInputChange = (val: string) => {
    setQuery(val)
    if (val.trim()) {
      setSuggestions(allTags.filter(t => t.includes(val)).slice(0, 6))
    } else {
      setSuggestions([])
    }
  }

  const links = [
    { name: '首页', href: '/' }, { name: '学习路径', href: '/paths' }, { name: '课程模块', href: '/modules' },
    { name: '工具矩阵', href: '/tools' }, { name: '提示词工程', href: '/prompts' }, { name: '项目实战', href: '/projects' }, { name: '社区', href: '/community' },
  ]

  const displayName = initialUsername || user?.email?.split('@')[0] || 'U'
  const avatarLetter = displayName.charAt(0).toUpperCase()
  const isSuperOrAdmin = isOwnerEmail(user?.email) || userRole === 'admin'
  
  return (
    <header style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 9999, background: 'var(--nav-bg)', backdropFilter: 'blur(20px)', borderBottom: '1px solid var(--border-subtle)', transition: 'all 0.3s' }}>
      <div className="nav-container" style={{ position: 'relative' }}>
        
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '12px', zIndex: 2 }}>
          <div style={{ width: 32, height: 32, borderRadius: 10, background: 'linear-gradient(135deg, var(--violet), var(--cyan))', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 900, fontSize: 14, boxShadow: '0 0 20px rgba(0, 212, 255, 0.3)' }}>O</div>
          <span style={{ fontFamily: 'Syne, sans-serif', fontWeight: 800, fontSize: 20, letterSpacing: '0.04em', color: 'var(--text-primary)' }}>OASIS</span>
        </Link>

        {/* 桌面端导航 */}
        <nav className="desktop-nav" style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: '24px', fontSize: 14, fontWeight: 500, zIndex: 1 }}>
          {links.map(link => (
            <Link key={link.href} href={link.href} style={{ color: pathname === link.href ? 'var(--text-primary)' : 'var(--text-secondary)', position: 'relative', transition: '0.2s', whiteSpace: 'nowrap' }}>
              {link.name}
              {pathname === link.href && <div style={{ position: 'absolute', bottom: -6, left: 0, right: 0, height: 2, background: 'var(--cyan)', boxShadow: '0 0 8px var(--cyan)' }} />}
            </Link>
          ))}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', zIndex: 2 }}>
          
          <button 
            ref={searchBtnRef}
            onClick={() => setIsSearchOpen(!isSearchOpen)} 
            style={{ background: 'none', border: 'none', color: isSearchOpen ? 'var(--cyan)' : 'var(--text-secondary)', fontSize: '14px', cursor: 'pointer', fontWeight: 500, transition: '0.3s' }}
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
                  e.stopPropagation();
                  setIsDropdownOpen(!isDropdownOpen);
                }} 
                style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg, var(--violet), var(--cyan))', border: '2px solid var(--border-subtle)', color: '#fff', fontWeight: 'bold', fontSize: '16px', display: 'grid', placeItems: 'center', cursor: 'pointer', transition: '0.3s', boxShadow: isDropdownOpen ? '0 0 15px rgba(0, 212, 255, 0.4)' : 'none', padding: 0, overflow: 'hidden' }}>
                {avatarUrl ? <img src={avatarUrl} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : avatarLetter}
              </button>
              {isDropdownOpen && (
                <div style={{ position: 'absolute', top: '48px', right: 0, width: '220px', background: 'var(--surface-card)', border: '1px solid var(--border-subtle)', borderRadius: '12px', padding: '8px', backdropFilter: 'blur(20px)', boxShadow: '0 10px 30px rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column', gap: '4px', zIndex: 10000 }}>
                  <div style={{ padding: '8px 12px', borderBottom: '1px dashed var(--border-subtle)', marginBottom: '4px' }}>
                    <p style={{ fontSize: '12px', color: 'var(--text-dim)', margin: 0 }}>{displayName}</p>
                    <p style={{ fontSize: '12px', color: 'var(--text-primary)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</p>
                  </div>
                  <Link href="/dashboard" className="dropdown-item" style={{ padding: '10px 12px', fontSize: '14px', color: 'var(--text-secondary)', textDecoration: 'none', borderRadius: '6px' }}>个人创作中心</Link>
                  <Link href="/notifications" className="dropdown-item" style={{ padding: '10px 12px', fontSize: '14px', color: 'var(--text-secondary)', textDecoration: 'none', borderRadius: '6px' }}>消息中心</Link>
                  {isSuperOrAdmin && <Link href="/admin" className="dropdown-item" style={{ padding: '10px 12px', fontSize: '14px', color: '#ffd700', textDecoration: 'none', borderRadius: '6px', background: 'rgba(255, 215, 0, 0.05)' }}>后台管理系统</Link>}
                  <button onClick={handleLogout} className="dropdown-item" style={{ padding: '10px 12px', fontSize: '14px', color: '#ff4444', background: 'transparent', border: 'none', borderRadius: '6px', textAlign: 'left', cursor: 'pointer' }}>退出登录</button>
                </div>
              )}
            </div>
          ) : (
            <div className="desktop-nav" style={{ display: 'flex', alignItems: 'center', gap: '12px', marginLeft: '8px' }}>
              <Link href="/register" style={{ color: 'var(--text-secondary)', fontSize: '14px', textDecoration: 'none', fontWeight: 500, transition: '0.3s' }}>注册</Link>
              <Link href="/login" style={{ padding: '6px 16px', borderRadius: '100px', border: '1px solid var(--cyan)', color: 'var(--cyan)', fontSize: '14px', textDecoration: 'none', fontWeight: 'bold', transition: '0.3s' }}>登录</Link>
            </div>
          )}

          {/* 👇 新增：移动端汉堡菜单按钮 */}
          <button 
            className="mobile-menu-btn"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            style={{ display: 'none', background: 'transparent', border: 'none', color: 'var(--text-primary)', fontSize: '24px', cursor: 'pointer' }}
          >
            {isMobileMenuOpen ? '✕' : '≡'}
          </button>
        </div>

        {/* 搜索框区域（同之前） */}
        {isSearchOpen && (
          <div 
            ref={searchRef} 
            onClick={(e) => e.stopPropagation()}
            style={{ position: 'absolute', top: '100%', left: 0, right: 0, padding: '20px 24px', background: 'var(--nav-bg)', backdropFilter: 'blur(20px)', borderBottom: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', alignItems: 'center', boxShadow: '0 10px 30px rgba(0,0,0,0.5)', animation: 'fadeInDown 0.3s ease' }}
          >
            <form onSubmit={(e) => handleSearchSubmit(e, query)} style={{ width: '100%', maxWidth: '600px', position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input 
                type="text" 
                value={query}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder="搜索课程、工具、提示词或标签..." 
                autoFocus 
                style={{ width: '100%', padding: '14px 88px 14px 48px', borderRadius: '100px', background: 'var(--bg-void)', border: '1px solid var(--border-glow)', color: 'var(--text-primary)', fontSize: '15px', outline: 'none', boxShadow: '0 0 20px rgba(0,212,255,0.1)' }} 
              />
              <span style={{ position: 'absolute', left: '18px', top: '50%', transform: 'translateY(-50%)', color: 'var(--cyan)', fontSize: '14px', fontWeight: 'bold' }}>搜</span>
              
              <button 
                type="submit"
                disabled={!hasQuery}
                style={{
                  position: 'absolute', right: '6px', top: '6px', bottom: '6px',
                  padding: '0 24px', borderRadius: '100px',
                  background: hasQuery ? 'var(--cyan)' : 'transparent', 
                  color: hasQuery ? '#05070d' : 'var(--text-dim)',
                  border: hasQuery ? 'none' : '1px solid var(--border-subtle)',
                  fontWeight: 'bold', fontSize: '14px', cursor: hasQuery ? 'pointer' : 'not-allowed',
                  boxShadow: hasQuery ? '0 0 15px rgba(0,212,255,0.3)' : 'none',
                  opacity: hasQuery ? 1 : 0.4,
                  transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                确认
              </button>
            </form>

            <div style={{ width: '100%', maxWidth: '600px', marginTop: '20px', display: 'flex', gap: '40px', flexWrap: 'wrap' }}>
              {!query && history.length > 0 && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', width: '200px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-dim)', fontFamily: 'Orbitron' }}>最近搜索</span>
                    <button onClick={() => { setHistory([]); localStorage.removeItem('oasis_search_history') }} style={{ background: 'none', border: 'none', color: 'var(--text-dim)', fontSize: '12px', cursor: 'pointer' }}>清空</button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {history.map(h => (
                      <span key={h} onClick={() => handleSearchSubmit(new Event('click') as any, h)} style={{ fontSize: '14px', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {query && suggestions.length > 0 && (
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-dim)', fontFamily: 'Orbitron', marginBottom: '12px' }}>推荐标签</div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {suggestions.map(tag => (
                      <span key={tag} onClick={() => handleSearchSubmit(new Event('click') as any, tag)} style={{ padding: '6px 12px', background: 'rgba(255,255,255,0.05)', borderRadius: '100px', fontSize: '13px', color: 'var(--cyan)', cursor: 'pointer', border: '1px solid var(--border-subtle)' }}>
                        # {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 👇 新增：移动端下拉抽屉 */}
        {isMobileMenuOpen && (
          <div 
            style={{
              position: 'absolute', top: '100%', left: 0, right: 0,
              background: 'var(--nav-bg)', backdropFilter: 'blur(20px)',
              borderBottom: '1px solid var(--border-subtle)',
              boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
              display: 'flex', flexDirection: 'column', padding: '24px',
              maxHeight: 'calc(100vh - 72px)', overflowY: 'auto',
              animation: 'fadeInDown 0.3s ease'
            }}
          >
            <nav style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
              {links.map(link => (
                <Link key={link.href} href={link.href} style={{ fontSize: '16px', fontWeight: pathname === link.href ? 'bold' : 'normal', color: pathname === link.href ? 'var(--cyan)' : 'var(--text-primary)' }}>
                  {link.name}
                </Link>
              ))}
            </nav>

            {!user && (
              <div style={{ display: 'flex', gap: '16px', marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border-subtle)' }}>
                <Link href="/login" style={{ flex: 1, padding: '12px', textAlign: 'center', background: 'var(--cyan)', color: '#05070d', borderRadius: '100px', fontWeight: 'bold', textDecoration: 'none' }}>登录</Link>
                <Link href="/register" style={{ flex: 1, padding: '12px', textAlign: 'center', border: '1px solid var(--cyan)', color: 'var(--cyan)', borderRadius: '100px', fontWeight: 'bold', textDecoration: 'none' }}>注册</Link>
              </div>
            )}
          </div>
        )}
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeInDown { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
        .dropdown-item:hover { background: rgba(0, 212, 255, 0.1) !important; }
        
        /* 移动端响应式代码 */
        @media (max-width: 900px) {
          .desktop-nav { display: none !important; }
          .mobile-menu-btn { display: block !important; }
        }
      `}} />
    </header>
  )
}