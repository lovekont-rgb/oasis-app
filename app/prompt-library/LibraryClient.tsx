'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from '@/app/components/Toast'
import styles from './library.module.css'
import type { PromptCategory, PromptLibraryItem } from './types'
import { toggleInteraction } from './actions'

export default function LibraryClient({
  initialPrompts,
  categories,
  interactions,
  userId,
  tree,
  activeCat,
  page,
  totalCount,
  pageSize,
}: {
  initialPrompts: PromptLibraryItem[]
  categories: PromptCategory[]
  interactions: { prompt_id: number; type: string }[]
  userId: string | null
  tree: Record<string, string[]>
  activeCat: string
  page: number
  totalCount: number
  pageSize: number
}) {
  const router = useRouter()
  const [copiedId, setCopiedId] = useState<number | null>(null)

  const [expandedCats, setExpandedCats] = useState<string[]>(() => {
    const parents: string[] = []
    Object.entries(tree || {}).forEach(([parent, children]) => {
      if (parent === activeCat || children.includes(activeCat)) {
        parents.push(parent)
      }
    })
    return parents
  })

  const [userActions, setUserActions] = useState<{ [key: number]: { liked: boolean; collected: boolean } }>(() => {
    const map: { [key: number]: { liked: boolean; collected: boolean } } = {}
    interactions.forEach((i) => {
      if (!map[i.prompt_id]) map[i.prompt_id] = { liked: false, collected: false }
      if (i.type === 'like') map[i.prompt_id].liked = true
      if (i.type === 'collect') map[i.prompt_id].collected = true
    })
    return map
  })

  const [counts, setCounts] = useState<{ [key: number]: { likes: number; collects: number } }>(() => {
    const map: { [key: number]: { likes: number; collects: number } } = {}
    initialPrompts.forEach((p) => {
      map[p.id] = { likes: p.likes, collects: p.collects }
    })
    return map
  })

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))

  const goTo = (nextCat: string, nextPage = 1) => {
    const params = new URLSearchParams()
    if (nextCat && nextCat !== 'featured') params.set('cat', nextCat)
    if (nextPage > 1) params.set('page', String(nextPage))
    const qs = params.toString()
    router.push(qs ? `/prompt-library?${qs}` : '/prompt-library')
  }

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

    setUserActions((prev) => ({
      ...prev,
      [id]: {
        ...currentAction,
        [type === 'like' ? 'liked' : 'collected']:
          !currentAction[type === 'like' ? 'liked' : 'collected'],
      },
    }))
    setCounts((prev) => ({
      ...prev,
      [id]: {
        ...currentCount,
        [type === 'like' ? 'likes' : 'collects']:
          currentCount[type === 'like' ? 'likes' : 'collects'] +
          (currentAction[type === 'like' ? 'liked' : 'collected'] ? -1 : 1),
      },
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
    if (name.includes('旧基础模板')) return '📐'
    return '📁'
  }

  const PREFERRED_ORDER = ['AI画图', '文案生成', '科研帮助', '代码开发', '休闲娱乐', '语言学习', '学业辅导', '教师教学', 'Office系列', '礼物挑选', '旧基础模板']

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
              onClick={() => goTo('featured', 1)}
              className={`${styles.menuItem} ${activeCat === 'featured' ? styles.menuItemActive : ''}`}
            >
              <span style={{ marginRight: '8px' }}>⭐</span>精选推荐
            </div>
          </li>

          <li style={{ marginBottom: '8px' }}>
            <div
              onClick={() => goTo('all', 1)}
              className={`${styles.menuItem} ${activeCat === 'all' ? styles.menuItemActive : ''}`}
            >
              <span style={{ marginRight: '8px' }}>📚</span>全部提示词
            </div>
          </li>

          {sortedRootNames.map((rootName) => {
            const isExpanded = expandedCats.includes(rootName)
            const childList = [...(tree[rootName] || [])].sort((a, b) => a.localeCompare(b, 'zh-CN'))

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
                  <span
                    style={{
                      fontSize: '12px',
                      color: 'var(--cyan)',
                      transition: 'transform 0.3s ease',
                      transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                    }}
                  >
                    ▶
                  </span>
                </div>

                {isExpanded && (
                  <ul style={{ listStyle: 'none', padding: '0 0 0 32px', marginTop: '4px' }}>
                    {childList.map((childName) => (
                      <li key={childName}>
                        <div
                          onClick={() => goTo(childName, 1)}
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
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 16,
            fontSize: 13,
            color: 'var(--text-secondary)',
            flexWrap: 'wrap',
          }}
        >
          <span>
            共 {totalCount} 条提示词 · 第 {page} / {totalPages} 页
          </span>
        </div>

        <div className={styles.masonryGrid}>
          {initialPrompts.map((prompt) => {
            const acts = userActions[prompt.id] || { liked: false, collected: false }
            const cnts = counts[prompt.id] || { likes: prompt.likes, collects: prompt.collects }

            return (
              <div key={prompt.id} className={styles.card}>
                {prompt.image_url && (
                  <div className={styles.imageWrapper}>
                    <Image
                      src={prompt.image_url}
                      alt={prompt.title}
                      width={500}
                      height={300}
                      className={styles.cardImage}
                      style={{ width: '100%', height: 'auto' }}
                    />
                  </div>
                )}
                <div className={styles.cardContent}>
                  <div className={styles.cardTags}>
                    <span className={styles.mainTag}>{prompt.tags?.[0] || '提示词'}</span>
                    {prompt.category && <span className={styles.subTag}>{prompt.category}</span>}
                    {prompt.tags?.slice(1).map((tag: string) => (
                      <Link
                        key={tag}
                        href={`/search?q=${encodeURIComponent(tag)}`}
                        className={styles.subTag}
                        style={{ textDecoration: 'none', cursor: 'pointer', color: 'var(--cyan)' }}
                      >
                        # {tag}
                      </Link>
                    ))}
                  </div>
                  <h3 className={styles.cardTitle}>{prompt.title}</h3>
                  <p className={styles.cardDesc}>{prompt.content}</p>
                  <div className={styles.cardFooter}>
                    <button
                      onClick={() => handleCopy(prompt.id, prompt.content)}
                      className={`${styles.actionBtn} ${copiedId === prompt.id ? styles.copied : ''}`}
                    >
                      {copiedId === prompt.id ? '已复制 ✓' : '复制提示词'}
                    </button>
                    <button
                      onClick={() => handleAction(prompt.id, 'like')}
                      className={styles.iconBtn}
                      style={{ color: acts.liked ? 'var(--danger, #ff4444)' : 'var(--text-dim)' }}
                    >
                      ❤️ {cnts.likes}
                    </button>
                    <button
                      onClick={() => handleAction(prompt.id, 'collect')}
                      className={styles.iconBtn}
                      style={{ color: acts.collected ? 'var(--gold, #ffd700)' : 'var(--text-dim)' }}
                    >
                      ⭐ {cnts.collects}
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {initialPrompts.length === 0 && (
          <p style={{ color: 'var(--text-dim)', marginTop: '20px' }}>
            {activeCat === 'featured'
              ? '暂无精选提示词，请切换到“全部提示词”或左侧分类查看。'
              : '该分类下暂无提示词。'}
          </p>
        )}

        {totalPages > 1 && (
          <div
            style={{
              marginTop: 32,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 14,
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => goTo(activeCat, page - 1)}
              style={{
                padding: '8px 18px',
                borderRadius: 100,
                border: '1px solid var(--border-subtle)',
                background: 'transparent',
                color: page <= 1 ? 'var(--text-dim)' : 'var(--text-primary)',
                fontSize: 13,
                cursor: page <= 1 ? 'not-allowed' : 'pointer',
                opacity: page <= 1 ? 0.5 : 1,
              }}
            >
              ← 上一页
            </button>

            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              第 {page} / {totalPages} 页
            </span>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => goTo(activeCat, page + 1)}
              style={{
                padding: '8px 18px',
                borderRadius: 100,
                border: '1px solid var(--cyan)',
                background: 'rgba(0, 212, 255, 0.1)',
                color: page >= totalPages ? 'var(--text-dim)' : 'var(--cyan)',
                fontSize: 13,
                fontWeight: 700,
                cursor: page >= totalPages ? 'not-allowed' : 'pointer',
                opacity: page >= totalPages ? 0.5 : 1,
              }}
            >
              下一页 →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}