import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import styles from './paths.module.css'

export const instant = false

export default async function PathsPage() {
  const supabase = await createClient()
  const { data: paths } = await supabase.from('learning_paths').select('*').order('sort_order', { ascending: true })

  return (
    <main className="page-container">
      <div className="ui-badge"><span className="ui-badge-dot"></span>LEARNING PATHS</div>
      <h1 className="ui-title">
        <span style={{ fontFamily: 'Orbitron, monospace' }}>{paths?.length || 0}</span> 个阶段， <span className="ui-title-gradient">每一步都有交付物</span>
      </h1>
      <p className="ui-subtitle" style={{ marginBottom: '80px' }}>
        2026 年做 AIGC 学习，最大的误区是“学工具”。企业看的是交付能力：你能否独立完成一条商业短视频、一部 AI 漫剧、一套完整作品集。这条路径以交付为锚点，拆解每个阶段的具体任务。
      </p>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {paths?.map((path, index) => (
          <Link 
            href={`/paths/${path.id}`} 
            key={path.id}
            className={styles.stage}
            style={{ 
              textDecoration: 'none', 
              borderBottom: index !== (paths.length - 1) ? '1px dashed var(--border-subtle)' : 'none',
            }}
          >
            <div className={styles.stageNumber}>
              {path.num}
            </div>

            <div className={styles.stageContent}>
              <h2 className={styles.stageTitle}>{path.title}</h2>
              <div className={styles.stageSubtitle}>{path.subtitle}</div>
              <p className={styles.stageDesc}>{path.description}</p>

              <div className={styles.infoGrid}>
                <div className={styles.infoCard}>
                  <h4>核心能力</h4>
                  <p>{path.core}</p>
                </div>
                <div className={styles.infoCard}>
                  <h4>工具栈</h4>
                  <div className={styles.toolsList}>
                    {path.tools?.map((tool: string, i: number) => (
                      <span key={i} className={styles.toolChip}>{tool}</span>
                    ))}
                  </div>
                </div>
                <div className={styles.infoCard}>
                  <h4>关键练习</h4>
                  <p>{path.practice}</p>
                </div>
              </div>

              <div className={styles.deliverable}>
                <span>阶段交付物：</span>
                <b>{path.deliverable}</b>
                <span style={{ fontSize: '13px', color: 'var(--text-dim)' }}>{path.deliverable_desc}</span>
              </div>

              <div className={styles.passBar}>
                {path.pass_criteria?.map((criteria: string, i: number) => (
                  <span key={i} className={styles.passChip}>
                    通关：{criteria}
                  </span>
                ))}
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className={styles.ctaGroup}>
        <Link href="/modules" className={styles.btnPrimary}>
          下一步：查看课程模块 →
        </Link>
      </div>
    </main>
  )
}