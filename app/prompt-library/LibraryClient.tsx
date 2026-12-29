'use client'

import { useState, useMemo } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { toast } from '@/app/components/Toast'
import styles from './library.module.css'
import type { PromptCategory, PromptLibraryItem } from './types'
import { toggleInteraction } from './actions'

const MAX_VISIBLE = 200

export default function LibraryClient({
  initialPrompts,
  categories,
  interactions,
  userId,
}: {
  initialPrompts: PromptLibraryItem[]
  categories: PromptCategory[]
  interactions: { prompt_id: number, type: string }[]
  userId: string | null
}) {
  const [activeCat, setActiveCat] = useState<string>('featured')
  const [expandedCats, setExpandedCats] = useState<string[]>([])
  const [copiedId, setCopiedId] = useState<number | null>(null)

  const [userActions, setUserActions] = useState<{ [key: number]: { liked: boolean, collected: boolean } }>(() => {
    const map: { [key: number]: { liked: boolean, collected: boolean } } = {}
    interactions.forEach(i => {
      if (!map[i.prompt_id]) map[i.prompt_id] = { liked: false, collected: false }
      if (i.type === 'like') map[i.prompt_id].liked = true
      if (i.type === 'collect') map[i.prompt_id].collected = true
    })
    return map
  })

  const [counts, setCounts] = useState<{ [key: number]: { likes: number, collects: number } }>(() => {
    const map: { [key: number]: { likes: number, collects: number } } = {}
    initialPrompts.forEach(p => map[p.id] = { likes: p.likes, collects: p.collects })
    return map
  })

  const tree = useMemo(() => {
    const map: { [parent: string]: Set<string> } = {}
    initialPrompts.forEach(p => {
      const parent = p.tags?.[0]?.trim() || '未分类'
      const child = p.category?.trim() || parent
      if (!map[parent]) map[parent] = new Set()
      map[parent].add(child)
    })
    return map
  }, [initialPrompts])

  const filteredPrompts = useMemo(() => {
    if (activeCat === 'featured') {
      return initialPrompts.filter(p => (p.likes || 0) > 3000)
    }
    if (activeCat === 'all') {
      return initialPrompts
    }
    return initialPrompts.filter(p =>
      (p.tags?.[0]?.trim() === activeCat) || (p.category?.trim() === activeCat)
    )
  }, [initialPrompts, activeCat])

  const visiblePrompts = filteredPrompts.slice(0, MAX_VISIBLE)

  const handleCopy = async (id: number, content: string) => {
    await navigator.clipboard.writeText(content)
    setCopiedId(id)
    toast.success('提示词已复制到剪贴板')
    setTimeout(() => setCopiedId(null), 2000)
  }

  const handleAction = async (id: number, type: 'like' | 'collect') => {
    if (!userId) return toast.warning('请先登录再操作！')

    const currentAction = userActions[id] || { liked: false, collected: false }
    const currentCount = counts[id] || { likes: 0, collects: 0 }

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

  const toggleExpand = (id: string) => {
    setExpandedCats((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    )
  }

  const getIcon = (name: string) => {
    if (name.includes('画图') || name.includes('图片')) return '🎨'
    if (name.includes('文案') || name.includes('写作')) return '✍️'
    if (name.includes('科研') || name.includes('学术')) return '🔬'
    if (name.includes('代码') || name.includes('开发')) return '💻'
    if (name.includes('娱乐') || name.includes('休闲')) return '🎮'
    if (name.includes('语言') || name.includes('学习')) return '🌍'
    if (name.includes('学业') || name.includes('辅导')) return '🎓'
    if (name.includes('教师')) return '🧑‍🏫'
    if (name.includes('Office')) return '📊'
    if (name.includes('礼物')) return '🎁'
    return '📁'
  }

  const PREFERRED_ORDER = ['AI画图', '文案生成', '科研帮助', '代码开发', '休闲娱乐', '语言学习', '学业辅导', '教师教学', 'Office系列', '礼物挑选']

  const sortedRootNames = Object.keys(tree).sort((a, b) => {
    const idxA = PREFERRED_ORDER.indexOf(a)
    const idxB = PREFERRED_ORDER.indexOf(b)
    if (idxA !== -1 && idxB !== -1) return idxA - idxB
    if (idxA !== -1) return -1
    if (idxB !== -1) return 1
    return a.localeCompare(b, 'zh-CN')
  })

  return (
    <div className={styles.layoutContainer}>
      <aside className={styles.sidebar}>
        <div style={{ padding: '0 16px 16px 16px', borderBottom: '1px solid var(--border-subtle)', marginBottom: '16px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 'bold' }}>提示词分类</h3>
        </div>

        <ul style={{ listStyle: 'none', padding: 0 }}>
          <li style={{ marginBottom: '8px' }}>
            <div
              onClick={() => setActiveCat('featured')}
              className={`${styles.menuItem} ${activeCat === 'featured' ? styles.menuItemActive : ''}`}
            >
              <span style={{ marginRight: '8px' }}>⭐</span>精选推荐
            </div>
          </li>

          <li style={{ marginBottom: '8px' }}>
            <div
              onClick={() => setActiveCat('all')}
              className={`${styles.menuItem} ${activeCat === 'all' ? styles.menuItemActive : ''}`}
            >
              <span style={{ marginRight: '8px' }}>📚</span>全部提示词
            </div>
          </li>

          {sortedRootNames.map((rootName) => {
            const isExpanded = expandedCats.includes(rootName)
            const childList = Array.from(tree[rootName]).sort((a, b) => a.localeCompare(b, 'zh-CN'))

            return (
              <li key={rootName} style={{ marginBottom: '8px' }}>
                <div
                  onClick={() => toggleExpand(rootName)}
                  className={styles.menuItem}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>{getIcon(rootName)}</span>
                    {rootName}
                  </span>
                  <span style={{ fontSize: '12px', color: 'var(--cyan)', transition: 'transform 0.3s ease', transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)' }}>▶</span>
                </div>

                {isExpanded && (
                  <ul style={{ listStyle: 'none', padding: '0 0 0 32px', marginTop: '4px' }}>
                    {childList.map((childName) => (
                      <li key={childName}>
                        <div
                          onClick={() => setActiveCat(childName)}
                          className={`${styles.menuItem} ${activeCat === childName ? styles.menuItemActive : ''}`}
                          style={{ fontSize: '13px', padding: '8px 12px' }}
                        >
                          {childName}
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
        {filteredPrompts.length > visiblePrompts.length && (
          <div
            style={{
              marginBottom: 16,
              padding: '10px 14px',
              borderRadius: 10,
              border: '1px solid var(--border-subtle)',
              background: 'rgba(0, 212, 255, 0.05)',
              color: 'var(--text-secondary)',
              fontSize: 13,
            }}
          >
            当前共 {filteredPrompts.length} 条，默认展示前 {MAX_VISIBLE} 条。可使用左侧分类缩小范围，或到搜索页按关键词查找。
          </div>
        )}

        <div className={styles.masonryGrid}>
          {visiblePrompts.map((prompt) => {
            const acts = userActions[prompt.id] || { liked: false, collected: false }
            const cnts = counts[prompt.id] || { likes: prompt.likes, collects: prompt.collects }

            return (
              <div key={prompt.id} className={styles.card}>
                {prompt.image_url && (
                  <div className={styles.imageWrapper}>
                    <Image src={prompt.image_url} alt={prompt.title} width={500} height={300} className={styles.cardImage} style={{ width: '100%', height: 'auto' }} />
                  </div>
                )}
                <div className={styles.cardContent}>
                  <div className={styles.cardTags}>
                    <span className={styles.mainTag}>{prompt.tags?.[0] || '提示词'}</span>
                    {prompt.category && <span className={styles.subTag}>{prompt.category}</span>}
                    {prompt.tags?.slice(1).map((tag: string) => (
                      <Link key={tag} href={`/search?q=${encodeURIComponent(tag)}`} className={styles.subTag} style={{ textDecoration: 'none', cursor: 'pointer', color: 'var(--cyan)' }}>
                        # {tag}
                      </Link>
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

        {filteredPrompts.length === 0 && (
          <p style={{ color: 'var(--text-dim)', marginTop: '20px' }}>
            {activeCat === 'featured' ? '暂无精选提示词，请切换到“全部提示词”或左侧分类查看。' : '该分类下暂无提示词。'}
          </p>
        )}
      </div>
    </div>
  )
}