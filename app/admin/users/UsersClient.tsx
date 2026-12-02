'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { updateUserRole, toggleUserMute, toggleUserBan } from './actions';

export default function UsersClient({ initialUsers, currentUserEmail }: { initialUsers: any[], currentUserEmail: string }) {
  const router = useRouter();
  const [users, setUsers] = useState(initialUsers);
  const [loading, setLoading] = useState<string | null>(null);

  const handleAction = async (id: string, actionFn: () => Promise<{ success: boolean; error?: string }>) => {
    setLoading(id);
    const res = await actionFn();
    setLoading(null);
    
    if (res.success) {
      router.refresh(); // 成功后刷新数据
    } else {
      alert(res.error); // 拦截失败时提示（如：不能操作同级管理员）
    }
  };

  return (
    <div style={{ overflowX: 'auto', background: 'var(--surface-card)', borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-secondary)', fontSize: 13 }}>
            <th style={{ padding: '16px' }}>用户邮箱</th>
            <th style={{ padding: '16px' }}>角色</th>
            <th style={{ padding: '16px' }}>状态</th>
            <th style={{ padding: '16px' }}>操作</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => {
            const isSelf = u.email === currentUserEmail;
            const isAdminTarget = u.role === 'admin';

            return (
              <tr key={u.id} style={{ borderBottom: '1px solid var(--border-subtle)', fontSize: 14 }}>
                <td style={{ padding: '16px', color: 'var(--text-primary)' }}>
                  {u.email} {isSelf && <span style={{ fontSize: 11, color: 'var(--cyan)', marginLeft: 8 }}>(自己)</span>}
                </td>
                <td style={{ padding: '16px' }}>
                  <span style={{ 
                    padding: '4px 10px', borderRadius: 100, fontSize: 12,
                    background: isAdminTarget ? 'rgba(255, 215, 0, 0.1)' : 'var(--bg-void)',
                    color: isAdminTarget ? '#ffd700' : 'var(--text-dim)',
                    border: `1px solid ${isAdminTarget ? 'rgba(255, 215, 0, 0.3)' : 'var(--border-subtle)'}`
                  }}>
                    {u.role === 'owner' ? '超管' : u.role === 'admin' ? '管理员' : '用户'}
                  </span>
                </td>
                <td style={{ padding: '16px', color: u.is_banned ? 'var(--danger)' : u.is_muted ? 'var(--warning)' : 'var(--text-dim)' }}>
                  {u.is_banned ? '已封禁' : u.is_muted ? '已禁言' : '正常'}
                </td>
                <td style={{ padding: '16px', display: 'flex', gap: 8 }}>
                  {/* 降级按钮：只有是 admin 且不是自己时显示 */}
                  {isAdminTarget && !isSelf && (
                    <button 
                      disabled={loading === u.id}
                      onClick={() => handleAction(u.id, () => updateUserRole(u.id, 'user'))}
                      style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid var(--border-subtle)', background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 12 }}
                    >
                      降级为普通用户
                    </button>
                  )}
                  {/* 升级按钮 */}
                  {u.role === 'user' && (
                    <button 
                      disabled={loading === u.id}
                      onClick={() => handleAction(u.id, () => updateUserRole(u.id, 'admin'))}
                      style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid var(--border-subtle)', background: 'transparent', color: 'var(--cyan)', cursor: 'pointer', fontSize: 12 }}
                    >
                      升为管理员
                    </button>
                  )}
                  
                  {/* 禁言/解禁 */}
                  {u.role !== 'owner' && !isSelf && (
                    <button 
                      disabled={loading === u.id}
                      onClick={() => handleAction(u.id, () => toggleUserMute(u.id, !u.is_muted))}
                      style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid var(--border-subtle)', background: 'transparent', color: u.is_muted ? 'var(--green)' : 'var(--warning)', cursor: 'pointer', fontSize: 12 }}
                    >
                      {u.is_muted ? '解除禁言' : '禁言'}
                    </button>
                  )}

                  {/* 封禁/解封 */}
                  {u.role !== 'owner' && !isSelf && (
                    <button 
                      disabled={loading === u.id}
                      onClick={() => handleAction(u.id, () => toggleUserBan(u.id, !u.is_banned))}
                      style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid var(--border-subtle)', background: 'transparent', color: u.is_banned ? 'var(--green)' : 'var(--danger)', cursor: 'pointer', fontSize: 12 }}
                    >
                      {u.is_banned ? '解除封禁' : '封禁'}
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}