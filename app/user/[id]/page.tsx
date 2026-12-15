import Link from 'next/link';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';

export const instant = false;

export default async function UserProfilePage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const userId = params.id;
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, username, avatar_url, bio, skills, role, created_at')
    .eq('id', userId)
    .maybeSingle();

  if (!profile) notFound();

  // 只展示已通过审核的作品
  const { data: items } = await supabase
    .from('portfolios')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'approved')
    .order('created_at', { ascending: false });

  const works = items || [];
  const totalLikes = works.reduce((sum, item) => sum + (item.likes_count || 0), 0);

  const displayName = profile.username || '匿名用户';
  const displayBio = profile.bio || '热爱 AIGC';
  const isAdmin = profile.role === 'admin';

  return (
    <main className="page-container" style={{ paddingTop: 120, paddingBottom: 80 }}>
      <div className="ui-badge" style={{ marginBottom: 24 }}>
        <span className="ui-badge-dot" />
        USER PROFILE
      </div>

      <div
        className="ui-card"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 40,
          padding: '48px 64px',
          marginBottom: 64,
          background: 'linear-gradient(145deg, rgba(14,20,38,0.8), rgba(5,7,13,0.9))',
          border: '1px solid var(--border-subtle)',
          borderRadius: 24,
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            width: 120,
            height: 120,
            borderRadius: '50%',
            background: 'linear-gradient(135deg, var(--violet), var(--cyan))',
            overflow: 'hidden',
            display: 'grid',
            placeItems: 'center',
            fontSize: 48,
            fontWeight: 'bold',
            color: '#fff',
            flexShrink: 0,
            boxShadow: '0 0 40px rgba(0, 212, 255, 0.2)',
          }}
        >
          {profile.avatar_url ? (
            <Image
              src={profile.avatar_url}
              alt={displayName}
              width={120}
              height={120}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            displayName.charAt(0).toUpperCase()
          )}
        </div>

        <div style={{ flex: 1, minWidth: 240 }}>
          <h1
            style={{
              fontSize: '2.5rem',
              fontFamily: 'Syne, sans-serif',
              fontWeight: 900,
              color: 'var(--text-primary)',
              marginBottom: 12,
              letterSpacing: '-0.02em',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            {displayName}
            {isAdmin && (
              <span
                style={{
                  fontSize: 12,
                  padding: '4px 12px',
                  borderRadius: 100,
                  background: 'rgba(255,215,0,0.1)',
                  border: '1px solid #ffd700',
                  color: '#ffd700',
                  fontWeight: 600,
                }}
              >
                官方
              </span>
            )}
          </h1>
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', marginBottom: 24 }}>
            {displayBio}
          </p>

          <div
            style={{
              display: 'flex',
              gap: 32,
              fontSize: 14,
              color: 'var(--text-primary)',
              marginBottom: 24,
              fontFamily: 'Orbitron, sans-serif',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{works.length}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>
                作品
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{totalLikes}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>
                获赞
              </span>
            </div>
          </div>

          {profile.skills && profile.skills.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {profile.skills.map((skill: string, i: number) => (
                <span
                  key={i}
                  style={{
                    fontSize: 12,
                    padding: '4px 12px',
                    borderRadius: 100,
                    background: 'rgba(0, 212, 255, 0.05)',
                    border: '1px solid rgba(0, 212, 255, 0.2)',
                    color: 'var(--cyan)',
                  }}
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <h2
        style={{
          fontSize: '2rem',
          fontFamily: 'Syne, sans-serif',
          fontWeight: 800,
          color: 'var(--text-primary)',
          marginBottom: 32,
        }}
      >
        TA 的作品
      </h2>

      {works.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '80px 0',
            border: '1px dashed var(--border-subtle)',
            borderRadius: 20,
          }}
        >
          <p style={{ color: 'var(--text-secondary)' }}>该用户暂无展示的作品。</p>
        </div>
      ) : (
        <div className="ui-grid-3">
          {works.map((item) => (
            <Link key={item.id} href={`/portfolio/${item.id}`} style={{ textDecoration: 'none' }}>
              <div className="ui-card" style={{ padding: 0, overflow: 'hidden', height: '100%' }}>
                <div style={{ position: 'relative', paddingTop: '60%', background: 'var(--bg-void)' }}>
                  <Image
                    src={
                      item.cover_url ||
                      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe'
                    }
                    alt={item.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    style={{ objectFit: 'cover' }}
                  />
                </div>
                <div style={{ padding: 20 }}>
                  <h3
                    style={{
                      fontSize: 16,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      marginBottom: 8,
                    }}
                  >
                    {item.title}
                  </h3>
                  <div style={{ display: 'flex', gap: 12, fontSize: 13, color: 'var(--text-dim)' }}>
                    <span>❤️ {item.likes_count || 0}</span>
                    <span>⭐ {item.collects_count || 0}</span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}