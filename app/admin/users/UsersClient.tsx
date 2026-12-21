'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  updateUserRole,
  toggleUserMute,
  toggleUserBan,
  grantAdvancedAccess,
  revokeAdvancedAccess,
  runAdvancedUnlockCheck,
} from './actions';
import { toast } from '@/app/components/Toast';

function formatTime(t?: string | null) {
  if (!t) return '—';
  const d = new Date(t);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString('zh-CN', { hour12: false });
}

export default function UsersClient(props: {
  initialUsers: any[];
  currentAdminEmail?: string;
  currentUserEmail?: string;
}) {
  const router = useRouter();
  const users = props.initialUsers;
  const [loading, setLoading] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const myEmail = props.currentUserEmail || props.currentAdminEmail || '';

  const handleAction = async (
    id: string,
    actionFn: () => Promise<{ success: boolean; error?: string }>
  ) => {
    if (loading === id) return;
    setLoading(id);

    try {
      const res = await actionFn();
      if (res?.success) {
        router.refresh();
      } else {
        toast.error(res?.error || '操作失败');
      }
    } catch (err: any) {
      toast.error(err?.message || '操作异常，请重试');
    } finally {
      setLoading(null);
    }
  };

  const handleCheckExpiring = async () => {
    if (checking) return;
    setChecking(true);
    try {
      const res = await runAdvancedUnlockCheck();
      if (res.success) {
        toast.success(`已检查即将到期/到期的进阶课用户，处理 ${res.processed || 0} 人`);
        router.refresh();
      } else {
        toast.error(res.error || '检查失败');
      }
    } catch (err: any) {
      toast.error(err?.message || '检查异常');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>
          进阶课权限到期前 3 天提醒、到期复核可在这里手动触发检查。
        </span>
        <button
          type="button"
          onClick={handleCheckExpiring}
          disabled={checking}
          style={{
            padding: '8px 14px',
            borderRadius: 100,
            border: '1px solid var(--cyan)',
            background: 'transparent',
            color: 'var(--cyan)',
            fontSize: 12,
            fontWeight: 700,
            cursor: checking ? 'not-allowed' : 'pointer',
          }}
        >
          {checking ? '检查中...' : '立即检查到期提醒'}
        </button>
      </div>

      <div style={{ overflowX: 'auto', background: 'var(--surface-card)', borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
        <table style={{ width: '100%', minWidth: 1100, borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-secondary)', fontSize: 13 }}>
              <th style={{ padding: '16px', whiteSpace: 'nowrap' }}>用户邮箱</th>
              <th style={{ padding: '16px', whiteSpace: 'nowrap' }}>角色</th>
              <th style={{ padding: '16px', whiteSpace: 'nowrap' }}>状态</th>
              <th style={{ padding: '16px', whiteSpace: 'nowrap' }}>进阶课权限</th>
              <th style={{ padding: '16px', whiteSpace: 'nowrap' }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const isSelf = u.email === myEmail;
              const isAdminTarget = u.role === 'admin';
              const unlock = u.advanced_unlock;
              const now = Date.now();
              const expiresAt = unlock?.expires_at ? new Date(unlock.expires_at).getTime() : 0;

              let advText = '未开通';
              let advColor = 'var(--text-dim)';
              if (unlock?.status === 'active' && expiresAt > now) {
                advText = `已开通 · 至 ${formatTime(unlock.expires_at)}`;
                advColor = 'var(--green)';
              } else if (unlock?.status === 'revoked') {
                advText = '已撤销';
                advColor = '#ff4444';
              } else if (unlock?.status === 'expired' || (unlock?.status === 'active' && expiresAt <= now)) {
                advText = '已过期';
                advColor = 'var(--warn)';
              }

              const isRowLoading = loading === u.id;

              return (
                <tr key={u.id} style={{ borderBottom: '1px solid var(--border-subtle)', fontSize: 14 }}>
                  <td style={{ padding: '16px', color: 'var(--text-primary)' }}>
                    {u.email} {isSelf && <span style={{ fontSize: 11, color: 'var(--cyan)', marginLeft: 8 }}>(自己)</span>}
                  </td>
                  <td style={{ padding: '16px' }}>
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: 100,
                        fontSize: 12,
                        background: isAdminTarget ? 'rgba(255, 215, 0, 0.1)' : 'var(--bg-void)',
                        color: isAdminTarget ? '#ffd700' : 'var(--text-dim)',
                        border: `1px solid ${isAdminTarget ? 'rgba(255, 215, 0, 0.3)' : 'var(--border-subtle)'}`,
                      }}
                    >
                      {u.role === 'owner' ? '超管' : u.role === 'admin' ? '管理员' : '用户'}
                    </span>
                  </td>
                  <td style={{ padding: '16px', color: u.is_banned ? 'var(--danger)' : u.is_muted ? 'var(--warning)' : 'var(--text-dim)', whiteSpace: 'nowrap' }}>
                    {u.is_banned ? '已封禁' : u.is_muted ? '已禁言' : '正常'}
                  </td>
                  <td style={{ padding: '16px', color: advColor, fontSize: 12, whiteSpace: 'nowrap' }}>
                    {advText}
                  </td>
                  <td style={{ padding: '16px' }}>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {isAdminTarget && !isSelf && (
                        <button
                          disabled={isRowLoading}
                          onClick={() => handleAction(u.id, () => updateUserRole(u.id, 'user'))}
                          style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid var(--border-subtle)', background: 'transparent', color: 'var(--text-secondary)', cursor: isRowLoading ? 'not-allowed' : 'pointer', fontSize: 12 }}
                        >
                          降级
                        </button>
                      )}
                      {u.role === 'user' && (
                        <button
                          disabled={isRowLoading}
                          onClick={() => handleAction(u.id, () => updateUserRole(u.id, 'admin'))}
                          style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid var(--border-subtle)', background: 'transparent', color: 'var(--cyan)', cursor: isRowLoading ? 'not-allowed' : 'pointer', fontSize: 12 }}
                        >
                          升为管理员
                        </button>
                      )}

                      {u.role !== 'owner' && !isSelf && (
                        <button
                          disabled={isRowLoading}
                          onClick={() => handleAction(u.id, () => toggleUserMute(u.id, !u.is_muted))}
                          style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid var(--border-subtle)', background: 'transparent', color: u.is_muted ? 'var(--green)' : 'var(--warning)', cursor: isRowLoading ? 'not-allowed' : 'pointer', fontSize: 12 }}
                        >
                          {u.is_muted ? '解禁言' : '禁言'}
                        </button>
                      )}

                      {u.role !== 'owner' && !isSelf && (
                        <button
                          disabled={isRowLoading}
                          onClick={() => handleAction(u.id, () => toggleUserBan(u.id, !u.is_banned))}
                          style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid var(--border-subtle)', background: 'transparent', color: u.is_banned ? 'var(--green)' : 'var(--danger)', cursor: isRowLoading ? 'not-allowed' : 'pointer', fontSize: 12 }}
                        >
                          {u.is_banned ? '解封' : '封禁'}
                        </button>
                      )}

                      {!isSelf && u.role !== 'owner' && (
                        <>
                          {!(unlock?.status === 'active' && expiresAt > now) ? (
                            <button
                              disabled={isRowLoading}
                              onClick={() => handleAction(u.id, () => grantAdvancedAccess(u.id, 365))}
                              style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid var(--green)', background: 'transparent', color: 'var(--green)', cursor: isRowLoading ? 'not-allowed' : 'pointer', fontSize: 12, whiteSpace: 'nowrap' }}
                            >
                              开通进阶课1年
                            </button>
                          ) : (
                            <>
                              <button
                                disabled={isRowLoading}
                                onClick={() => handleAction(u.id, () => grantAdvancedAccess(u.id, 365))}
                                style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid var(--cyan)', background: 'transparent', color: 'var(--cyan)', cursor: isRowLoading ? 'not-allowed' : 'pointer', fontSize: 12, whiteSpace: 'nowrap' }}
                              >
                                续期1年
                              </button>
                              <button
                                disabled={isRowLoading}
                                onClick={() => handleAction(u.id, () => revokeAdvancedAccess(u.id))}
                                style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid var(--danger)', background: 'transparent', color: 'var(--danger)', cursor: isRowLoading ? 'not-allowed' : 'pointer', fontSize: 12, whiteSpace: 'nowrap' }}
                              >
                                撤销进阶课
                              </button>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}