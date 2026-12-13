'use client';

import { toast } from '@/app/components/Toast'
import Image from 'next/image'
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { updateProfile, updatePassword, updateAvatar } from './actions';

export default function SettingsClient({ initialUser, initialProfile }: { initialUser: any, initialProfile: any }) {
  const supabase = createClient();
  const router = useRouter();
  
  // 基础资料 state
  const [username, setUsername] = useState(initialProfile.username || '');
  const [bio, setBio] = useState(initialProfile.bio || '');
  const [skills, setSkills] = useState((initialProfile.skills || []).join(', '));
  const [github, setGithub] = useState(initialProfile.social_links?.github || '');
  const [avatarUrl, setAvatarUrl] = useState(initialProfile.avatar_url || null);
  
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // 改密 state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  // 上传头像
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error('头像大小不能超过 2MB');
      return;
    }
    setUploading(true);
    setMsg(null);
    
    const fileExt = file.name.split('.').pop();
    const fileName = `${initialUser.id}-${Date.now()}.${fileExt}`;
    const { error: uploadError } = await supabase.storage.from('avatars').upload(fileName, file, { upsert: true });
    
    if (uploadError) {
      setMsg({ type: 'err', text: '上传失败：' + uploadError.message });
      setUploading(false);
      return;
    }
    
    const { data } = supabase.storage.from('avatars').getPublicUrl(fileName);
    
    // 专门调用 updateAvatar 写库
    const res = await updateAvatar(data.publicUrl);
    
    if (res.success) {
      setAvatarUrl(data.publicUrl);
      setMsg({ type: 'ok', text: '头像已更新' });
      router.refresh(); // 局部刷新数据
    } else {
      setMsg({ type: 'err', text: res.error || '更新头像失败' });
    }
    setUploading(false);
  };

  // 保存基础资料
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const res = await updateProfile({ username, bio, skills, github });
    if (res.success) {
      toast.success('资料已保存');
      router.refresh();
    } else {
      setMsg({ type: 'err', text: res.error || '保存失败' });
    }
    setSaving(false);
  };

  // 解绑 GitHub
  const handleUnbindGithub = async () => {
    if (!window.confirm('确定要解除 GitHub 绑定吗？')) return;
    setGithub('');
    setSaving(true);
    setMsg(null);
    const res = await updateProfile({ username, bio, skills, github: '' });
    if (res.success) {
      setMsg({ type: 'ok', text: 'GitHub 已解绑' });
    } else {
      setMsg({ type: 'err', text: res.error || '解绑失败' });
    }
    setSaving(false);
  };

  // 修改密码
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setMsg({ type: 'err', text: '两次输入的密码不一致' });
      return;
    }
    setChangingPassword(true);
    setMsg(null);
    const res = await updatePassword(newPassword);
    if (res.success) {
      setMsg({ type: 'ok', text: '密码已更新' });
      setNewPassword('');
      setConfirmPassword('');
    } else {
      setMsg({ type: 'err', text: res.error || '修改失败' });
    }
    setChangingPassword(false);
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border-subtle)',
    background: 'rgba(0, 0, 0, 0.2)', color: 'var(--text-primary)', fontSize: 14, outline: 'none', fontFamily: 'inherit',
  };
  
  const labelStyle: React.CSSProperties = { fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' };
  const cardStyle: React.CSSProperties = { background: 'var(--surface-card)', border: '1px solid var(--border-subtle)', borderRadius: 16, padding: 24, marginBottom: 24 };

  return (
    <div style={{ maxWidth: 720 }}>
      {msg && (
        <div style={{
          padding: '12px 16px', borderRadius: 8, fontSize: 14, marginBottom: 24,
          background: msg.type === 'ok' ? 'rgba(60, 220, 140, 0.1)' : 'var(--danger-bg)',
          color: msg.type === 'ok' ? 'var(--green)' : 'var(--danger)',
          border: `1px solid ${msg.type === 'ok' ? 'var(--green)' : 'var(--danger)'}`,
        }}>
          {msg.text}
        </div>
      )}

      {/* 1. 基础资料 */}
      <form onSubmit={handleSaveProfile} style={cardStyle}>
        <h2 style={{ fontSize: 18, fontFamily: 'Syne, sans-serif', fontWeight: 700, marginBottom: 20, color: 'var(--text-primary)' }}>基础资料</h2>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 20 }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg, var(--violet), var(--cyan))', overflow: 'hidden', display: 'grid', placeItems: 'center', color: '#fff', fontSize: 24, fontWeight: 'bold' }}>
{avatarUrl ? <Image src={avatarUrl} alt="avatar" width={64} height={64} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (username.charAt(0).toUpperCase() || 'U')}          </div>
          <div>
            <label style={{ padding: '8px 16px', borderRadius: 100, border: '1px solid var(--cyan)', color: 'var(--cyan)', fontSize: 13, cursor: 'pointer', display: 'inline-block' }}>
              {uploading ? '上传中…' : '更换头像'}
              <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarUpload} disabled={uploading} />
            </label>
            <p style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 6 }}>支持 JPG/PNG，最大 2MB</p>
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>昵称</label>
          <input value={username} onChange={e => setUsername(e.target.value)} style={inputStyle} placeholder="你的昵称" />
        </div>
        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>个人简介</label>
          <textarea value={bio} onChange={e => setBio(e.target.value)} rows={3} style={{ ...inputStyle, resize: 'vertical' }} placeholder="一句话介绍自己" />
        </div>
        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>技能标签（用逗号分隔）</label>
          <input value={skills} onChange={e => setSkills(e.target.value)} style={inputStyle} placeholder="如：AI绘画, 视频剪辑, 提示词工程" />
        </div>
        <div style={{ marginBottom: 24 }}>
          <label style={labelStyle}>GitHub 主页</label>
          <div style={{ display: 'flex', gap: 12 }}>
            <input value={github} onChange={e => setGithub(e.target.value)} style={{ ...inputStyle, flex: 1 }} placeholder="https://github.com/yourname" />
            {github && (
              <button type="button" onClick={handleUnbindGithub} style={{ padding: '0 16px', borderRadius: 10, border: '1px solid var(--danger)', color: 'var(--danger)', background: 'transparent', cursor: 'pointer', fontSize: 13, whiteSpace: 'nowrap' }}>
                解除绑定
              </button>
            )}
          </div>
        </div>

        <button type="submit" disabled={saving} style={{ padding: '10px 28px', borderRadius: 100, border: 'none', background: saving ? 'var(--border-subtle)' : 'linear-gradient(120deg, var(--cyan), #4ae0ff)', color: '#05070d', fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer' }}>
          {saving ? '保存中…' : '保存资料'}
        </button>
      </form>

      {/* 2. 修改密码 */}
      <form onSubmit={handleUpdatePassword} style={cardStyle}>
        <h2 style={{ fontSize: 18, fontFamily: 'Syne, sans-serif', fontWeight: 700, marginBottom: 20, color: 'var(--text-primary)' }}>修改密码</h2>
        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>新密码</label>
          <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} style={inputStyle} placeholder="至少 6 位" />
        </div>
        <div style={{ marginBottom: 24 }}>
          <label style={labelStyle}>确认新密码</label>
          <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} style={inputStyle} placeholder="再次输入新密码" />
        </div>
        <button type="submit" disabled={changingPassword || !newPassword} style={{ padding: '10px 28px', borderRadius: 100, border: '1px solid var(--cyan)', background: 'transparent', color: 'var(--cyan)', fontWeight: 700, cursor: (changingPassword || !newPassword) ? 'not-allowed' : 'pointer' }}>
          {changingPassword ? '更新中…' : '更新密码'}
        </button>
      </form>
    </div>
  );
}