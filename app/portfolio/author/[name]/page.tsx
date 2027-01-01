import Image from 'next/image';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

export const instant = false;

export default async function AuthorPage(props: { params: Promise<{ name: string }> }) {
  const params = await props.params;
  const routeParam = decodeURIComponent(params.name || '');
  const supabase = await createClient();

  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(routeParam);

  // 1. 优先解析到真实用户，统一跳到 /user/[id]
  let profile: { id: string } | null = null;

  if (isUUID) {
    const { data } = await supabase.from('profiles').select('id').eq('id', routeParam).maybeSingle();
    profile = data;
  } else {
    const { data } = await supabase.from('profiles').select('id').eq('username', routeParam).maybeSingle();
    profile = data;
  }

  if (profile?.id) {
    redirect(`/user/${profile.id}`);
  }

  // 2. 旧数据兜底：只有 portfolios.author_name，没有对应 profiles
  const { data: legacyWorks } = await supabase
    .from('portfolios')
    .select('id, title, cover_url, likes_count, collects_count, created_at')
    .eq('author_name', routeParam)
    .eq('status', 'approved')
    .order('created_at', { ascending: false });

  const works = legacyWorks || [];

  return (
    <main className="page-container" style={{ paddingTop: 120, paddingBottom: 80 }}>
      <div className="ui-badge" style={{ marginBottom: 24 }}>
        <span className="ui-badge-dot" />
        LEGACY AUTHOR PAGE
      </div>

      <div className="ui-card" style={{ padding: '32px 40px', marginBottom: 40 }}>
        <h1 style={{ fontSize: '2rem', fontFamily: 'Syne, sans-serif', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
          {routeParam || '匿名创作者'}
        </h1>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>
          该用户名尚未绑定新的个人主页，以下仅展示历史作品。
        </p>
      </div>

      {works.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '80px 0', border: '1px dashed var(--border-subtle)', borderRadius: 20 }}>
          <p style={{ color: 'var(--text-secondary)' }}>该创作者暂无展示的作品。</p>
        </div>
      ) : (
        <div className="ui-grid-3">
          {works.map((item) => (
            <Link key={item.id} href={`/portfolio/${item.id}`} style={{ textDecoration: 'none' }}>
              <div className="ui-card" style={{ padding: 0, overflow: 'hidden', height: '100%' }}>
                <div style={{ position: 'relative', paddingTop: '60%', background: 'var(--bg-void)' }}>
                  <Image
                    src={item.cover_url || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe'}
                    alt={item.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    style={{ objectFit: 'cover' }}
                  />
                </div>
                <div style={{ padding: 20 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>{item.title}</h3>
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