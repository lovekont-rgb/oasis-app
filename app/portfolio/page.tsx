import { createClient } from '@/lib/supabase/server';
import PortfolioClient from './PortfolioClient';

export const instant = false;
export const dynamic = 'force-dynamic'; // 彻底关闭静态缓存，每次刷新必须重新查库
export const revalidate = 0;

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

  // 2. 把有 user_id 的，和只有 author_name 的都提取出来
  const userIds = [...new Set(items.map((i) => i.user_id).filter(Boolean))];
  const authorNames = [...new Set(items.map((i) => i.author_name).filter(Boolean))];

  let profileMapById: Record<string, { avatar_url: string | null; username: string | null }> = {};
  let profileMapByName: Record<string, { avatar_url: string | null; username: string | null }> = {};

  // 3. 按 ID 去匹配用户表
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, avatar_url, username')
      .in('id', userIds);
    if (profiles) {
      profileMapById = Object.fromEntries(profiles.map((p) => [p.id, p]));
    }
  }

  // 4. 按名字去匹配用户表（对付没有 user_id 的后台代发作品）
  if (authorNames.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, avatar_url, username')
      .in('username', authorNames);
    if (profiles) {
      profileMapByName = Object.fromEntries(profiles.map((p) => [p.username, p]));
    }
  }

  // 5. 把查到的头像和最新名字拼装进作品数据
  const portfolios = items.map((item) => {
    // 优先按 user_id 找，找不到再按 author_name 找
    const profile = item.user_id 
      ? profileMapById[item.user_id] 
      : profileMapByName[item.author_name];
      
    return {
      ...item,
      // 如果找到了头像就换上，如果没有，就保留原本的
      author_avatar: profile?.avatar_url || null,
      author_name: profile?.username || item.author_name || '匿名用户',
    };
  });

  // 6. 查互动状态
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