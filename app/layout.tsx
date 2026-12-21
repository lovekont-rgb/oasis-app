import { isOwnerEmail } from '@/lib/auth/constants'
import { ToastProvider } from './components/Toast'
import './globals.css'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import { createClient } from '@/lib/supabase/server'
import { Suspense } from 'react'
import NetworkStatus from './components/NetworkStatus'
import BFCacheCleaner from './components/BFCacheCleaner'

export const metadata = { title: 'OASIS | 创意无限增长' }

async function NavbarWrapper() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  let role = 'user'
  let avatar_url = null
  let username = null

  if (user) {
    const { data: profile } = await supabase.from('profiles').select('role, avatar_url, username').eq('id', user.id).single()
    if (profile) {
      role = profile.role || 'user'
      avatar_url = profile.avatar_url
      username = profile.username
    }
  }

  if (isOwnerEmail(user?.email)) {
    role = 'admin'
  }

  return <Navbar initialUser={user} userRole={role} avatarUrl={avatar_url} initialUsername={username} />
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&family=Inter:wght@300;400;500;600;700&family=Orbitron:wght@500;700;900&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{var t=localStorage.getItem('oasis-theme')||'dark';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('data-theme',d?'dark':'light');document.documentElement.setAttribute('data-theme-pref',t);}catch(e){}})();` }} />
      </head>
      <body>
        <BFCacheCleaner />
        <ToastProvider />
        <NetworkStatus />
        <Suspense fallback={<div style={{ height: '72px', background: 'var(--nav-bg)', borderBottom: '1px solid var(--border-subtle)' }} />}>
          <NavbarWrapper />
        </Suspense>

        <div style={{ paddingTop: '90px', minHeight: 'calc(100vh - 300px)' }}>
          {children}
        </div>
        <Footer />
      </body>
    </html>
  )
}