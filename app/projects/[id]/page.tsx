import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { Metadata } from 'next'

export const instant = false

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const resolvedParams = await params
  const supabase = await createClient()
  const { data: project } = await supabase.from('project_items').select('title, description').eq('id', resolvedParams.id).single()
  if (!project) return { title: '项目未找到 - OASIS' }
  return {
    title: `${project.title} - OASIS 商业项目实战`,
    description: project.description || `参与 ${project.title} 项目实战，对接真实商业需求。`,
  }
}

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params
  const projectId = resolvedParams.id
  const supabase = await createClient()

  const [{ data: project }, { data: workflowCandidates }] = await Promise.all([
    supabase.from('project_items').select('*').eq('id', projectId).single(),
    supabase
      .from('workflows')
      .select('id, title, summary, deliverable, difficulty, cover_icon, project_ids')
      .eq('status', 'published'),
  ])

  if (!project) notFound()

  const { data: details } = await supabase.from('project_details').select('*').eq('project_id', projectId).single()

  const relatedWorkflows = (workflowCandidates || [])
    .filter((w: any) =>
      Array.isArray(w.project_ids) && w.project_ids.map(Number).includes(Number(projectId))
    )
    .slice(0, 3)

  const { data: { user } } = await supabase.auth.getUser()
  let myParticipation: any = null
  if (user) {
    const { data } = await supabase
      .from('portfolios')
      .select('id, status, title, reject_reason')
      .eq('user_id', user.id)
      .eq('project_id', Number(projectId))
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    myParticipation = data
  }

  return (
    <main className="page-container">
      <div style={{ marginBottom: '24px', fontSize: '14px', color: 'var(--text-secondary)' }}>
        <Link href="/projects" style={{ color: 'var(--cyan)' }}>项目实战</Link> / {project.title}
      </div>

      <div className="responsive-grid">
        <div>
          <div className="ui-badge"><span className="ui-badge-dot"></span>{project.tag}</div>
          <h1 className="ui-title" style={{ fontSize: '3rem' }}>{project.title}</h1>
          <p className="ui-subtitle" style={{ maxWidth: '100%', marginBottom: '32px' }}>{project.description}</p>
          <div className="ui-card" style={{ marginBottom: '32px', padding: '32px' }}>
            <h3 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '16px', color: 'var(--text-primary)' }}>项目实战背景</h3>
            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.8, fontSize: '15px' }}>{details?.background || '暂无背景介绍，请联系管理员补充。'}</p>
          </div>

          <h3 style={{ fontSize: '1.4rem', fontWeight: 700, margin: '40px 0 24px', color: 'var(--text-primary)' }}>标准交付流程</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {details?.process_steps?.map((step: any, index: number) => (
              <div key={index} style={{ display: 'flex', gap: '20px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(0,212,255,0.1)', color: 'var(--cyan)', display: 'grid', placeItems: 'center', fontWeight: 'bold', border: '1px solid var(--cyan)', fontFamily: 'Orbitron' }}>{index + 1}</div>
                  {index !== details.process_steps.length - 1 && <div style={{ width: 2, flex: 1, background: 'var(--border-subtle)', marginTop: '8px' }}></div>}
                </div>
                <div className="ui-card" style={{ flex: 1, padding: '20px' }}>
                  <h4 style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '8px' }}>{step.title}</h4>
                  <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>{step.desc}</p>
                </div>
              </div>
            ))}
            {!details?.process_steps && <p style={{ color: 'var(--text-dim)' }}>暂无流程说明。</p>}
          </div>
        </div>

        <div className="sticky-sidebar">
          <div className="ui-card" style={{ marginBottom: '24px' }}>
            <div style={{ marginBottom: '24px' }}>
              <span style={{ fontSize: '13px', color: 'var(--text-dim)', display: 'block', marginBottom: '8px' }}>参考报价</span>
              <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--cyan)', fontFamily: 'Orbitron' }}>{project.price} <span style={{ fontSize: '14px', color: 'var(--text-secondary)', fontFamily: 'Inter', fontWeight: 'normal' }}>{project.unit}</span></div>
            </div>
            <div style={{ marginBottom: '24px' }}>
              <span style={{ fontSize: '13px', color: 'var(--text-dim)', display: 'block', marginBottom: '12px' }}>阶段交付物</span>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {project.deliverables?.map((item: string, i: number) => (
                  <li key={i} style={{ fontSize: '14px', color: 'var(--text-secondary)', display: 'flex', gap: '8px' }}><span style={{ color: 'var(--green)' }}>✓</span> {item}</li>
                ))}
              </ul>
            </div>
            <div>
              <span style={{ fontSize: '13px', color: 'var(--text-dim)', display: 'block', marginBottom: '12px' }}>项目准入要求</span>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {details?.requirements?.map((req: string, i: number) => (
                  <li key={i} style={{ fontSize: '13px', color: 'var(--text-secondary)', display: 'flex', gap: '8px' }}><span style={{ color: 'var(--warn)' }}>❗</span> {req}</li>
                ))}
              </ul>
            </div>
          </div>

          {myParticipation ? (
            <div className="ui-card" style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>你已提交过实战作品</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: myParticipation.status === 'approved' ? 'var(--green)' : myParticipation.status === 'rejected' ? '#ff4444' : 'var(--warn)' }}>
                {myParticipation.status === 'approved' ? '✓ 审核通过（已计入实战次数）' : myParticipation.status === 'rejected' ? '✕ 已驳回' : '⏳ 审核中'}
              </div>
              {myParticipation.status === 'rejected' && myParticipation.reject_reason && (
                <div style={{ fontSize: 12, color: '#ff4444', marginTop: 6 }}>{myParticipation.reject_reason}</div>
              )}
              <Link href="/dashboard/portfolio" style={{ display: 'block', marginTop: 12, fontSize: 12, color: 'var(--cyan)', textDecoration: 'none' }}>
                去「我的作品」查看/修改 →
              </Link>
            </div>
          ) : null}

          <Link
            href={`/dashboard/portfolio?projectId=${project.id}`}
            style={{ display: 'block', textAlign: 'center', textDecoration: 'none', width: '100%', padding: '16px', borderRadius: '100px', background: 'linear-gradient(120deg, var(--cyan), #4ae0ff)', color: '#05070d', fontWeight: 800, fontSize: '16px', boxShadow: '0 0 30px rgba(0,212,255,0.3)' }}
          >
            提交实战作品（参加项目实战）
          </Link>
          <p style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 10, lineHeight: 1.6 }}>
            提交作品并关联本项目，管理员审核通过后计为参加项目实战 1 次；可选择仅作为实战记录不公开。
          </p>
        </div>
      </div>

      {relatedWorkflows.length > 0 && (
        <div style={{ marginTop: '80px', borderTop: '1px solid var(--border-subtle)', paddingTop: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '24px', color: 'var(--text-primary)' }}>🧭 推荐工作流</h2>
          <div className="ui-grid-3">
            {relatedWorkflows.map((wf: any) => (
              <Link key={wf.id} href={`/workflows/${wf.id}`} style={{ textDecoration: 'none' }}>
                <div className="ui-card" style={{ padding: '24px', height: '100%', transition: 'all 0.3s' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span style={{ fontSize: 24 }}>{wf.cover_icon || '🎬'}</span>
                    <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 100, border: '1px solid rgba(0,212,255,0.3)', color: 'var(--cyan)' }}>
                      {wf.difficulty || '入门'}
                    </span>
                  </div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '8px' }}>{wf.title}</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '16px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {wf.summary || '组合工作流实战指南'}
                  </p>
                  <span style={{ fontSize: '12px', color: 'var(--cyan)' }}>查看完整流程 →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </main>
  )
}