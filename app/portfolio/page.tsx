import { createClient } from '@/lib/supabase/server';
import PortfolioClient from './PortfolioClient';

export const instant = false;
export const revalidate = 0; // 强制不缓存，每次访问都拿最新数据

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

  // 2. 提取所有作品的 user_id，去 profiles 表查最新头像和名字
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

  // 3. 把最新头像和最新名字合并进作品数据
  const portfolios = items.map((item) => {
    const profile = profileMap[item.user_id];
    return {
      ...item,
      author_avatar: profile?.avatar_url || null,
      author_name: profile?.username || item.author_name || '匿名用户',
    };
  });

  // 4. 查当前用户的互动状态（点赞/踩/收藏）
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
        PORTFOLIO
      </div>
      <h1 className="ui-title">
        作品<span className="ui-title-gradient">广场</span>
      </h1>
      <p className="ui-subtitle">
        在这里见证每一次交付。点赞、收藏你喜欢的作品，或者上传你自己的项目。
      </p>

      <PortfolioClient
        initialPortfolios={portfolios}
        userInteractions={userInteractions}
        currentUser={user}
      />
    </main>
  );
}