'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { Notification } from '@/lib/types/notification';
import { formatRelativeTime } from '@/lib/format';
import { NOTIFICATION_ICONS } from '@/lib/notification-meta';
import { getBellData, markAllRead, markRead } from '@/app/notifications/actions';
import styles from './notificationBell.module.css';

const OPERATOR_VERBS: Record<string, string> = {
  portfolio_like: '赞了你的作品',
  portfolio_collect: '收藏了你的作品',
  portfolio_comment: '评论了你的作品',
  question_new_reply: '回复了你的提问',
};

export default function NotificationBell() {
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  const load = useCallback(async () => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    try {
      const data = await getBellData();
      setCount(data.count);
      setItems(data.items);
    } catch {
      // 忽略轮询失败
    }
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 60000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', load);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', load);
    };
  }, [load, pathname]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const onItemClick = async (n: Notification) => {
    setOpen(false);

    if (n.id < 0 || n.sub_type === 'pending_review_summary') {
      if (n.link) router.push(n.link);
      return;
    }

    if (!n.is_read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      setCount((c) => Math.max(0, c - 1));
      try {
        await markRead(n.id);
      } catch {
        // 忽略
      }
    }

    if (n.link) router.push(n.link);
  };

  const onMarkAll = async () => {
    setItems((prev) => prev.map((x) => (x.id < 0 ? x : { ...x, is_read: true })));
    try {
      await markAllRead();
    } catch {
      // 忽略
    }
    await load();
  };

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <button
        type="button"
        className={styles.bell}
        onClick={() => {
          setOpen((v) => {
            const next = !v;
            if (next) load();
            return next;
          });
        }}
        aria-label="消息通知"
        aria-expanded={open}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {count > 0 && (
          <span className={styles.badge}>{count > 99 ? '99+' : count}</span>
        )}
      </button>

      {open && (
        <div className={styles.panel} role="dialog" aria-label="最近消息">
          <div className={styles.panelHead}>
            <span>消息通知</span>
            {count > 0 && (
              <button type="button" className={styles.markAll} onClick={onMarkAll}>
                全部已读
              </button>
            )}
          </div>

          <div className={styles.list}>
            {items.length === 0 ? (
              <div className={styles.empty}>
                <div className={styles.emptyIcon}>🔔</div>
                <div>暂无新消息</div>
              </div>
            ) : (
              items.map((n) => {
                const verb = n.sub_type ? OPERATOR_VERBS[n.sub_type] : undefined;
                const showActor = !!(n.actor && verb);
                const countLabel = (n.actor_count || 1) > 1 ? ` 等 ${n.actor_count} 人` : '';

                return (
                  <button
                    key={n.id}
                    type="button"
                    className={`${styles.item} ${n.is_read ? styles.read : ''}`}
                    onClick={() => onItemClick(n)}
                  >
                    <span className={styles.icon}>{NOTIFICATION_ICONS[n.type] ?? '🔔'}</span>
                    <span className={styles.itemBody}>
                      <span className={styles.itemTitle}>{n.title}</span>

                      {showActor && n.actor && (
                        <span
                          className={styles.actorRow}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpen(false);
                            router.push(`/user/${n.actor!.id}`);
                          }}
                        >
                          {n.actor.avatar_url ? (
                            <Image
                              src={n.actor.avatar_url}
                              alt={n.actor.username || ''}
                              width={22}
                              height={22}
                              className={styles.actorAvatar}
                              style={{ objectFit: 'cover' }}
                            />
                          ) : (
                            <span className={styles.actorAvatarFallback}>
                              {(n.actor.username || 'U').charAt(0).toUpperCase()}
                            </span>
                          )}
                          <span className={styles.actorName}>
                            {n.actor.username || '匿名用户'}{countLabel}
                          </span>
                          <span className={styles.actorVerb}>{verb}</span>
                        </span>
                      )}

                      {n.content && <span className={styles.itemContent}>{n.content}</span>}
                      <span className={styles.itemTime}>{formatRelativeTime(n.created_at)}</span>
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <Link href="/notifications" className={styles.viewAll} onClick={() => setOpen(false)}>
            查看全部消息 →
          </Link>
        </div>
      )}
    </div>
  );
}