import { createClient } from '@/lib/supabase/server';
import PortfolioClient from './PortfolioClient';

export const instant = false;

export default async function PortfolioPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // 1. 查作品
  const { data: rawPortfolios } = await supabase
    .from('portfolios')
    .select('*')
    .eq('status', 'approved')
    .order('created_at', { ascending: false });

  const items = rawPortfolios || [];

  // 2. 提取 user_id 去查最新头像和名字，拼装数据
  const userIds = [...new Set(items.map((i) => i.user_id).filter(Boolean))];
  let profileMap: Record<string, { avatar_url: string | null; username: string | null }> = {};
  
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, avatar_url, username')
      .in('id', userIds);
    if (profiles) {
      profileMap = Object.fromEntries(profiles.map((p) => [p.id, p]));
    }
  }

  const portfolios = items.map((item) => {
    const profile = profileMap[item.user_id];
    return {
      ...item,
      author_avatar: profile?.avatar_url || null,
      author_name: profile?.username || item.author_name || '匿名用户',
    };
  });

  // 3. 查互动
  let userInteractions: any[] = [];
  if (user) {
    const { data } = await supabase
      .from('portfolio_interactions')
      .select('*')
      .eq('user_id', user.id);
    userInteractions = data || [];
  }

  return (
    <main className="page-container">
      <div className="ui-badge">
        <span className="ui-badge-dot" />
        GALLERY
      </div>
      <h1 className="ui-title">
        作品<span className="ui-title-gradient">广场</span>
      </h1>
      <p className="ui-subtitle">
        汇集学员的优秀 AIGC 实践作品、商业交付案例与创意灵感。
      </p>

      <PortfolioClient
        initialPortfolios={portfolios}
        userInteractions={userInteractions}
        currentUser={user}
      />
    </main>
  );
}