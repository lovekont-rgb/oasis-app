'use client'

import { useState } from 'react'
import styles from './library.module.css'
import type { PromptCategory, PromptLibraryItem } from './types'
import { toggleInteraction } from './actions'

export default function LibraryClient({
  initialPrompts,
  categories,
  interactions,
  userId
}: {
  initialPrompts: PromptLibraryItem[]
  categories: PromptCategory[]
  interactions: { prompt_id: number, type: string }[]
  userId: string | null
}) {
  const [activeCat, setActiveCat] = useState<number | 'all'>('all')
  const [expandedCats, setExpandedCats] = useState<number[]>([])
  const [copiedId, setCopiedId] = useState<number | null>(null)
  
  // 管理用户点赞、收藏的状态
  const [userActions, setUserActions] = useState<{ [key: number]: { liked: boolean, collected: boolean } }>(() => {
    const map: { [key: number]: { liked: boolean, collected: boolean } } = {}
    interactions.forEach(i => {
      if (!map[i.prompt_id]) map[i.prompt_id] = { liked: false, collected: false }
      if (i.type === 'like') map[i.prompt_id].liked = true
      if (i.type === 'collect') map[i.prompt_id].collected = true
    })
    return map
  })

  // 管理数字变化
  const [counts, setCounts] = useState<{ [key: number]: { likes: number, collects: number } }>(() => {
    const map: { [key: number]: { likes: number, collects: number } } = {}
    initialPrompts.forEach(p => map[p.id] = { likes: p.likes, collects: p.collects })
    return map
  })

  const filteredPrompts = initialPrompts.filter((p) => {
    if (activeCat === 'all') return true
    return p.category_id === activeCat
  })

  const handleCopy = async (id: number, content: string) => {
    await navigator.clipboard.writeText(content)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const handleAction = async (id: number, type: 'like' | 'collect') => {
    if (!userId) return alert('请先登录！')
    
    const currentAction = userActions[id] || { liked: false, collected: false }
    const currentCount = counts[id] || { likes: 0, collects: 0 }
    
    // 乐观更新界面
    setUserActions(prev => ({
      ...prev,
      [id]: { ...currentAction, [type === 'like' ? 'liked' : 'collected']: !currentAction[type === 'like' ? 'liked' : 'collected'] }
    }))
    setCounts(prev => ({
      ...prev,
      [id]: { ...currentCount, [type === 'like' ? 'likes' : 'collects']: currentCount[type === 'like' ? 'likes' : 'collects'] + (currentAction[type === 'like' ? 'liked' : 'collected'] ? -1 : 1) }
    }))

    await toggleInteraction(id, type)
  }

  const toggleExpand = (id: number) => {
    setExpandedCats((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    )
  }

  const validCategoryIds = new Set(initialPrompts.map((p) => p.category_id))
  const roots = categories.filter((c) => !c.parent_id)

  return (
    <div className={styles.layoutContainer}>
      <aside className={styles.sidebar}>
        <div style={{ padding: '0 16px 16px 16px', borderBottom: '1px solid var(--border-subtle)', marginBottom: '16px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 'bold' }}>提示词分类</h3>
        </div>

        <ul style={{ listStyle: 'none', padding: 0 }}>
          <li style={{ marginBottom: '8px' }}>
            <div onClick={() => setActiveCat('all')} className={`${styles.menuItem} ${activeCat === 'all' ? styles.menuItemActive : ''}`}>
              <span style={{ marginRight: '8px' }}>⭐</span>精选推荐
            </div>
          </li>

          {roots.map((root) => {
            const children = categories.filter((c) => c.parent_id === root.id && validCategoryIds.has(c.id))
            if (children.length === 0) return null
            const isExpanded = expandedCats.includes(root.id)

            return (
              <li key={root.id} style={{ marginBottom: '8px' }}>
                <div onClick={() => toggleExpand(root.id)} className={styles.menuItem} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>📁 {root.name}</span>
                  <span style={{ fontSize: '10px' }}>{isExpanded ? '▼' : '▶'}</span>
                </div>
                {isExpanded && (
                  <ul style={{ listStyle: 'none', padding: '0 0 0 32px', marginTop: '4px' }}>
                    {children.map((child) => (
                      <li key={child.id}>
                        <div onClick={() => setActiveCat(child.id)} className={`${styles.menuItem} ${activeCat === child.id ? styles.menuItemActive : ''}`} style={{ fontSize: '13px', padding: '8px 12px' }}>
                          {child.name}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </aside>

      <div style={{ flex: 1, minWidth: 0, width: '100%' }}>
        <div className={styles.masonryGrid}>
          {filteredPrompts.map((prompt) => {
            const acts = userActions[prompt.id] || { liked: false, collected: false }
            const cnts = counts[prompt.id] || { likes: prompt.likes, collects: prompt.collects }

            return (
              <div key={prompt.id} className={styles.card}>
                {/* 图片展示区域 */}
                {prompt.image_url && (
                  <div className={styles.imageWrapper}>
                    <img src={prompt.image_url} alt={prompt.title} className={styles.cardImage} />
                  </div>
                )}

                <div className={styles.cardContent}>
                  <div className={styles.cardTags}>
                    <span className={styles.mainTag}>
                      {prompt.category === '画图' ? '🎨 画图' : prompt.category === '写作' ? '✍️ 写作' : prompt.category}
                    </span>
                    {prompt.tags?.map((tag) => (
                      <span key={tag} className={styles.subTag}>{tag}</span>
                    ))}
                  </div>

                  <h3 className={styles.cardTitle}>{prompt.title}</h3>
                  <p className={styles.cardDesc}>{prompt.content}</p>

                  <div className={styles.cardFooter}>
                    <button onClick={() => handleCopy(prompt.id, prompt.content)} className={`${styles.actionBtn} ${copiedId === prompt.id ? styles.copied : ''}`}>
                      {copiedId === prompt.id ? '已复制 ✓' : '复制提示词'}
                    </button>
                    <button onClick={() => handleAction(prompt.id, 'like')} className={styles.iconBtn} style={{ color: acts.liked ? 'var(--danger, #ff4444)' : 'var(--text-dim)' }}>
                      ❤️ {cnts.likes}
                    </button>
                    <button onClick={() => handleAction(prompt.id, 'collect')} className={styles.iconBtn} style={{ color: acts.collected ? 'var(--gold, #ffd700)' : 'var(--text-dim)' }}>
                      ⭐ {cnts.collects}
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        {filteredPrompts.length === 0 && <p style={{ color: 'var(--text-dim)', marginTop: '20px' }}>该分类下暂无提示词。</p>}
      </div>
    </div>
  )
}