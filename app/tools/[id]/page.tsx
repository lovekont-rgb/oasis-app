import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'

export const instant = false

export default async function ToolDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  // 1. 查询当前工具详情
  const { data: tool } = await supabase.from('tools').select('*').eq('id', id).single()
  
  if (!tool) {
    notFound()
  }

  // 2. 查询同类推荐工具
  const { data: relatedTools } = await supabase
    .from('tools')
    .select('id, name, description, pricing')
    .eq('category', tool.category)
    .neq('id', id)
    .limit(3)

  // 3. 分类和定价的 UI 映射
  const catMap: Record<string, string> = {
    text: '文本生成', image: '图像生成', video: '视频生成',
    code: '代码开发', audio: '音频处理', office: '办公效率'
  }
  const pricingMap: Record<string, string> = {
    free: '🟢 免费', paid: '🟡 付费', oss: '🔵 开源'
  }

  return (
    // 【调整 1】：paddingTop 从 100px 缩小至 80px
    <main className="page-container" style={{ paddingTop: '80px', minHeight: '100vh' }}>
      
      {/* 面包屑导航 */}
      {/* 【调整 2】：marginBottom 缩小至 8px */}
      <div style={{ marginBottom: '8px', fontSize: '14px', color: 'var(--text-dim)' }}>
        <Link href="/tools" style={{ color: 'var(--text-dim)', textDecoration: 'none' }}>工具矩阵</Link>
        <span style={{ margin: '0 8px' }}>/</span>
        <span style={{ color: 'var(--cyan)' }}>{tool.name}</span>
      </div>

      {/* 顶部大标题 */}
      <h1 style={{ 
        fontSize: '3rem', 
        fontWeight: '900', 
        margin: '0 0 20px 0', 
        color: 'var(--text-primary)',
        letterSpacing: '-0.02em',
        textShadow: '0 0 30px rgba(0, 212, 255, 0.1)'
      }}>
        {tool.name}
      </h1>

      {/* 工具名片区 */}
      <div className="ui-card" style={{ padding: '40px', marginBottom: '40px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '20px' }}>
        <div>
          <p style={{ fontSize: '1.1rem', color: 'var(--text-secondary)', margin: '0 0 20px 0', maxWidth: '600px', lineHeight: 1.6 }}>
            {tool.description || '探索该工具的无限可能。'}
          </p>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <span className="ui-badge" style={{ background: 'rgba(0, 212, 255, 0.1)', border: '1px solid var(--cyan)' }}>
              📁 {catMap[tool.category] || '未分类'}
            </span>
            <span className="ui-badge" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
              {pricingMap[tool.pricing] || '💰 价格未标明'}
            </span>
          </div>
        </div>

        {/* 官网跳转按钮 */}
        <div style={{ display: 'flex', gap: '16px' }}>
          {tool.website_url ? (
            <a href={tool.website_url} target="_blank" rel="noopener noreferrer" className="ui-button" style={{
              padding: '12px 32px', borderRadius: '100px', background: 'var(--cyan)', color: '#05070d',
              fontWeight: 'bold', textDecoration: 'none', display: 'inline-block', boxShadow: '0 0 20px rgba(0,212,255,0.3)',
              transition: 'transform 0.2s', cursor: 'pointer'
            }}>
              🚀 立即访问官网 ↗
            </a>
          ) : (
            <span style={{
              padding: '12px 32px', borderRadius: '100px', background: 'rgba(255,255,255,0.05)', 
              color: 'var(--text-dim)', border: '1px solid var(--border-subtle)',
              fontWeight: 'bold', display: 'inline-block', cursor: 'not-allowed'
            }}>
              暂无直达链接
            </span>
          )}
        </div>
      </div>

      {/* 主体：双栏内容区 */}
      {/* 【调整 3】：通过 alignItems: 'stretch' 让左右等高，左侧内部 flex 撑开 */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '40px', alignItems: 'stretch' }}>
        
        {/* 左栏：深度解析 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px', height: '100%' }}>
          
          {/* 加上 flex: 1，让这个卡片自动撑满剩余高度，与右侧三个块对齐 */}
          <div className="ui-card" style={{ padding: '32px', flex: 1, display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '20px', color: 'var(--text-primary)' }}>📖 工具介绍</h2>
            {tool.full_description ? (
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.8, whiteSpace: 'pre-wrap', flex: 1 }}>{tool.full_description}</p>
            ) : (
              <div style={{ padding: '20px', background: 'rgba(0,0,0,0.2)', borderRadius: '8px', borderLeft: '3px solid var(--text-dim)', color: 'var(--text-dim)', fontFamily: 'monospace', flex: 1 }}>
                &gt; 终端提示：该工具的作者暂未提供详细说明书，建议直接访问官网探索。
              </div>
            )}
          </div>

          <div className="ui-card" style={{ padding: '32px' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '20px', color: 'var(--text-primary)' }}>✨ 核心功能</h2>
            {tool.features && tool.features.length > 0 ? (
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                {tool.features.map((feature: string, i: number) => (
                  <span key={i} style={{ padding: '8px 16px', background: 'rgba(123,97,255,0.1)', color: 'var(--violet)', border: '1px solid rgba(123,97,255,0.3)', borderRadius: '100px', fontSize: '14px' }}>
                    {feature}
                  </span>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--text-dim)' }}>暂无具体功能列表</p>
            )}
          </div>
        </div>

        {/* 右栏：相关信息（三块不动） */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', position: 'sticky', top: '90px' }}>
          
          {/* 块 1：价格说明 */}
          <div className="ui-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '16px', color: 'var(--text-primary)' }}>💵 价格说明</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', lineHeight: 1.6 }}>
              {tool.pricing === 'free' ? '该工具提供免费使用额度，可直接体验。' : 
               tool.pricing === 'oss' ? '该工具完全开源，支持本地化部署与修改。' : 
               '该工具需付费订阅，建议前往官网查看最新定价方案。'}
            </p>
          </div>

          {/* 块 2：适用平台 */}
          <div className="ui-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '16px', color: 'var(--text-primary)' }}>🌐 适用平台</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', lineHeight: 1.6 }}>
              网页版 / iOS / Android / 桌面端 (Windows/macOS)
            </p>
          </div>

          {/* 块 3：官方链接 */}
          <div className="ui-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '16px', color: 'var(--text-primary)' }}>🔗 官方链接</h3>
            {tool.website_url ? (
               <a href={tool.website_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--cyan)', fontSize: '14px', wordBreak: 'break-all' }}>
                 {tool.website_url.replace('https://', '')}
               </a>
            ) : (
               <p style={{ color: 'var(--text-dim)', fontSize: '14px' }}>暂未提供</p>
            )}
          </div>

        </div>
      </div>

      {/* 底部：相关推荐 */}
      {relatedTools && relatedTools.length > 0 && (
        <div style={{ marginTop: '80px', borderTop: '1px solid var(--border-subtle)', paddingTop: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '24px', color: 'var(--text-primary)' }}>🔍 同类推荐工具</h2>
          <div className="ui-grid-3">
            {relatedTools.map((rt) => (
              <Link key={rt.id} href={`/tools/${rt.id}`} style={{ textDecoration: 'none' }}>
                <div className="ui-card" style={{ padding: '24px', height: '100%', transition: 'all 0.3s' }}>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>{rt.name}</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '16px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {rt.description || '暂无简介'}
                  </p>
                  <span style={{ fontSize: '12px', color: 'var(--cyan)' }}>查看详情 →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </main>
  )
}