import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import styles from './modules.module.css'

export const instant = false

export default async function ModulesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // 去数据库拉取数据
  const { data: modulesData } = await supabase.from('courses').select('*').order('id')

  // 统一的标签渲染逻辑
  const renderAccessTag = (level: string) => {
    let text = 'PUBLIC'
    let color = 'var(--green)'      // 绿色：公开
    let bg = 'rgba(60, 220, 140, 0.1)'

    if (level === 'logged_in') {
      text = 'LOGIN REQ'
      color = 'var(--cyan)'         // 青色：需登录
      bg = 'rgba(0, 212, 255, 0.1)'
    } else if (level === 'advanced') {
      text = 'ADVANCED'
      color = 'var(--violet)'       // 紫色：进阶
      bg = 'rgba(123, 97, 255, 0.1)'
    } else if (level === 'private') {
      text = 'PRIVATE'
      color = 'var(--warn)'         // 黄色：内部
      bg = 'rgba(255, 180, 60, 0.1)'
    }

    return (
      <span style={{
        fontSize: '10px',
        padding: '2px 8px',
        borderRadius: '4px',
        border: `1px solid ${color}`,
        color: color,
        background: bg,
        fontFamily: 'Orbitron, monospace',
        letterSpacing: '0.1em',
        fontWeight: 'bold',
        whiteSpace: 'nowrap'
      }}>
        {text}
      </span>
    )
  }

  return (
    <main className="page-container">
      <div className="ui-badge"><span className="ui-badge-dot"></span>COURSE MODULES</div>
      <h1 className="ui-title">
        按能力组织， <span className="ui-title-gradient">不按工具堆砌</span>
      </h1>
      <p className="ui-subtitle">
        每个模块包含大纲、课时、先修要求和配套项目。课时为参考值，实际学习节奏因人而异。建议按“学习路径”的阶段顺序推进，但模块之间可以交叉参考。
      </p>

      <div className="ui-grid-2">
        {modulesData?.map((mod) => {
          // 默认如果没有 access_level 字段，按 public 处理
          const level = mod.access_level || 'public'

          return (
            <Link href={`/modules/${mod.id}`} key={mod.id} className="ui-card" style={{ display: 'flex', flexDirection: 'column', textDecoration: 'none' }}>
              
              <div className={styles.cardTop}>
                {/* 标题与标签的容器，保持在一行 */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0 }}>{mod.title}</h2>
                  {renderAccessTag(level)}
                </div>
                <div className={styles.iconBox}>{mod.icon}</div>
              </div>
              
              <div className={styles.meta}>{mod.meta}</div>
              <p className={styles.desc}>{mod.description}</p>
              
              <ul className={styles.syllabus}>
                {mod.syllabus?.map((item: string, i: number) => (
                  <li key={i}>
                    <span className={styles.number}>{String(i + 1).padStart(2, '0')}</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              
              <div className={styles.prereq}>先修：<b>{mod.prereq}</b></div>
              
              <div className={styles.chips}>
                {mod.chips?.map((chip: string, i: number) => (
                  <span key={i} className={styles.chip}>{chip}</span>
                ))}
              </div>
            </Link>
          )
        })}
      </div>

      <div className={styles.ctaGroup}>
        <Link href="/prompts" className={styles.btnPrimary}>深入提示词工程 →</Link>
        <Link href="/projects" className={styles.btnGhost}>查看项目实战</Link>
      </div>
    </main>
  )
}