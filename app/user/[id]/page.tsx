import Link from 'next/link';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import FollowButton from './FollowButton';

export const instant = false;

function countLessons(chapters: any[]): number {
  if (!Array.isArray(chapters)) return 0;
  return chapters.reduce((sum, ch) => sum + (Array.isArray(ch?.lessons) ? ch.lessons.length : 0), 0);
}

function accessTag(level: string) {
  if (level === 'logged_in') return { text: '普通用户课', color: 'var(--cyan)', border: 'var(--cyan)' };
  if (level === 'advanced') return { text: '进阶课', color: 'var(--violet)', border: 'var(--violet)' };
  if (level === 'private') return { text: '内部课', color: 'var(--warn)', border: 'var(--warn)' };
  return { text: '公开课', color: 'var(--green)', border: 'var(--green)' };
}

export default async function UserProfilePage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const rawParam = decodeURIComponent(params.id || '');
  const supabase = await createClient();

  const { data: { user: currentUser } } = await supabase.auth.getUser();

  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawParam);

  let profile: any = null;
  if (isUUID) {
    const { data } = await supabase
      .from('profiles')
      .select('id, username, avatar_url, bio, skills, role, created_at')
      .eq('id', rawParam)
      .maybeSingle();
    profile = data;
  } else {
    const { data } = await supabase
      .from('profiles')
      .select('id, username, avatar_url, bio, skills, role, created_at')
      .eq('username', rawParam)
      .maybeSingle();
    profile = data;
  }

  if (!profile) notFound();

  const userId = profile.id;

  const [
    { data: items },
    { data: courseItems },
    { data: questionItems },
    { data: replyItemsRaw },
  ] = await Promise.all([
    supabase
      .from('portfolios')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'approved')
      .order('created_at', { ascending: false }),
    supabase
      .from('courses')
      .select('id, title, icon, meta, description, access_level, group_id, chapters')
      .eq('author_id', userId)
      .eq('status', 'approved')
      .order('id', { ascending: false }),
    supabase
      .from('community_questions')
      .select('id, title, content, admin_reply, created_at')
      .eq('user_id', userId)
      .eq('status', 'approved')
      .order('created_at', { ascending: false }),
    supabase
      .from('community_question_replies')
      .select('id, question_id, content, created_at')
      .eq('user_id', userId)
      .eq('status', 'approved')
      .order('created_at', { ascending: false }),
  ]);

  const works = items || [];
  const courses = courseItems || [];
  const questions = questionItems || [];
  let replies = replyItemsRaw || [];

  if (replies.length > 0) {
    const questionIds = Array.from(new Set(replies.map((r: any) => r.question_id).filter(Boolean)));
    if (questionIds.length > 0) {
      const { data: relatedQuestions } = await supabase
        .from('community_questions')
        .select('id, title')
        .in('id', questionIds);
      const questionTitleMap = new Map(
        (relatedQuestions || []).map((q: any) => [q.id, q.title])
      );
      replies = replies.map((r: any) => ({
        ...r,
        question_title: questionTitleMap.get(r.question_id) || '提问',
      }));
    }
  }

  const groupIds = Array.from(new Set(courses.map((c: any) => c.group_id).filter(Boolean)));
  const groupMap: Record<string, string> = {};
  if (groupIds.length > 0) {
    const { data: groups } = await supabase.from('course_groups').select('id, name').in('id', groupIds);
    (groups || []).forEach((g: any) => {
      groupMap[String(g.id)] = g.name;
    });
  }

  let followersCount = 0;
  let followingCount = 0;
  let isFollowing = false;

  try {
    const [followersRes, followingRes, followStateRes] = await Promise.all([
      supabase
        .from('follows')
        .select('id', { count: 'exact', head: true })
        .eq('following_id', userId),
      supabase
        .from('follows')
        .select('id', { count: 'exact', head: true })
        .eq('follower_id', userId),
      currentUser && currentUser.id !== userId
        ? supabase
            .from('follows')
            .select('id')
            .eq('follower_id', currentUser.id)
            .eq('following_id', userId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    followersCount = followersRes.count || 0;
    followingCount = followingRes.count || 0;
    isFollowing = !!followStateRes.data;
  } catch {
    followersCount = 0;
    followingCount = 0;
    isFollowing = false;
  }

  const totalLikes = works.reduce((sum, item) => sum + (item.likes_count || 0), 0);

  const displayName = profile.username || '匿名用户';
  const displayBio = profile.bio || '热爱 AIGC';
  const isAdmin = profile.role === 'admin';
  const isSelf = !!currentUser && currentUser.id === userId;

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
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 12 }}>
            <h1
              style={{
                fontSize: '2.5rem',
                fontFamily: 'Syne, sans-serif',
                fontWeight: 900,
                color: 'var(--text-primary)',
                margin: 0,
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

            {!isSelf && currentUser && (
              <FollowButton
                targetUserId={userId}
                initialIsFollowing={isFollowing}
                targetUsername={profile.username || userId}
              />
            )}

            {isSelf && (
              <span
                style={{
                  fontSize: 12,
                  padding: '4px 12px',
                  borderRadius: 100,
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-dim)',
                }}
              >
                这是你的主页
              </span>
            )}
          </div>

          <p style={{ fontSize: 15, color: 'var(--text-secondary)', marginBottom: 24 }}>
            {displayBio}
          </p>

          <div
            style={{
              display: 'flex',
              gap: 24,
              fontSize: 14,
              color: 'var(--text-primary)',
              marginBottom: 20,
              fontFamily: 'Orbitron, sans-serif',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{works.length}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>作品</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{courses.length}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>课程</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{totalLikes}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>获赞</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{followersCount}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>粉丝</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{followingCount}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>关注</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{questions.length}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>提问</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{replies.length}</span>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'Inter, sans-serif' }}>回复</span>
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
        TA 发布的课程
      </h2>

      {courses.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '60px 0',
            border: '1px dashed var(--border-subtle)',
            borderRadius: 20,
            marginBottom: 64,
          }}
        >
          <p style={{ color: 'var(--text-secondary)' }}>该用户暂无已发布的课程。</p>
        </div>
      ) : (
        <div className="ui-grid-3" style={{ marginBottom: 64 }}>
          {courses.map((course: any) => {
            const tag = accessTag(course.access_level || 'public');
            const lessons = countLessons(course.chapters || []);
            return (
              <Link key={course.id} href={`/modules/${course.id}`} style={{ textDecoration: 'none' }}>
                <div className="ui-card" style={{ padding: 24, height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(0,212,255,0.1)', display: 'grid', placeItems: 'center', color: 'var(--cyan)', fontSize: 20 }}>
                        {course.icon || '📚'}
                      </span>
                      <div>
                        <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                          {course.title}
                        </h3>
                        <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>
                          {course.group_id ? groupMap[String(course.group_id)] || '课程模块' : '课程模块'}
                        </span>
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        padding: '2px 8px',
                        borderRadius: 100,
                        border: `1px solid ${tag.border}`,
                        color: tag.color,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {tag.text}
                    </span>
                  </div>

                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6, flex: 1, marginBottom: 16 }}>
                    {course.description || '暂无课程介绍'}
                  </p>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--text-dim)', borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
                    <span>{course.meta || `${lessons} 课时`}</span>
                    <span style={{ color: 'var(--cyan)', fontWeight: 600 }}>去学习 →</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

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
            marginBottom: 64,
          }}
        >
          <p style={{ color: 'var(--text-secondary)' }}>该用户暂无展示的作品。</p>
        </div>
      ) : (
        <div className="ui-grid-3" style={{ marginBottom: 64 }}>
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
                  <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>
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

      <h2
        style={{
          fontSize: '2rem',
          fontFamily: 'Syne, sans-serif',
          fontWeight: 800,
          color: 'var(--text-primary)',
          marginBottom: 32,
        }}
      >
        TA 的提问
      </h2>

      {questions.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '60px 0',
            border: '1px dashed var(--border-subtle)',
            borderRadius: 20,
            marginBottom: 64,
          }}
        >
          <p style={{ color: 'var(--text-secondary)' }}>该用户暂无已通过的提问。</p>
        </div>
      ) : (
        <div className="ui-grid-2" style={{ marginBottom: 64 }}>
          {questions.map((q: any) => (
            <Link key={q.id} href={`/community/qa#q-${q.id}`} style={{ textDecoration: 'none' }}>
              <div className="ui-card" style={{ padding: 24, height: '100%', display: 'flex', flexDirection: 'column' }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>
                  {q.title}
                </h3>
                <p
                  style={{
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                    lineHeight: 1.6,
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    marginBottom: 16,
                  }}
                >
                  {q.content || '暂无内容'}
                </p>
                <div
                  style={{
                    marginTop: 'auto',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 12,
                    color: 'var(--text-dim)',
                    borderTop: '1px solid var(--border-subtle)',
                    paddingTop: 12,
                  }}
                >
                  <span>{new Date(q.created_at).toLocaleDateString('zh-CN')}</span>
                  <span style={{ color: 'var(--cyan)', fontWeight: 600 }}>查看提问 →</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <h2
        style={{
          fontSize: '2rem',
          fontFamily: 'Syne, sans-serif',
          fontWeight: 800,
          color: 'var(--text-primary)',
          marginBottom: 32,
        }}
      >
        TA 的回复
      </h2>

      {replies.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '60px 0',
            border: '1px dashed var(--border-subtle)',
            borderRadius: 20,
          }}
        >
          <p style={{ color: 'var(--text-secondary)' }}>该用户暂无已通过的回复。</p>
        </div>
      ) : (
        <div className="ui-grid-2">
          {replies.map((r: any) => (
            <Link key={r.id} href={`/community/qa#q-${r.question_id}`} style={{ textDecoration: 'none' }}>
              <div className="ui-card" style={{ padding: 24, height: '100%', display: 'flex', flexDirection: 'column' }}>
                <div style={{ fontSize: 12, color: 'var(--cyan)', marginBottom: 8, fontWeight: 600 }}>
                  回复：{r.question_title || '提问'}
                </div>
                <p
                  style={{
                    fontSize: 14,
                    color: 'var(--text-primary)',
                    lineHeight: 1.6,
                    display: '-webkit-box',
                    WebkitLineClamp: 4,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    marginBottom: 16,
                  }}
                >
                  {r.content || '暂无内容'}
                </p>
                <div
                  style={{
                    marginTop: 'auto',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 12,
                    color: 'var(--text-dim)',
                    borderTop: '1px solid var(--border-subtle)',
                    paddingTop: 12,
                  }}
                >
                  <span>{new Date(r.created_at).toLocaleDateString('zh-CN')}</span>
                  <span style={{ color: 'var(--cyan)', fontWeight: 600 }}>查看原问题 →</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}