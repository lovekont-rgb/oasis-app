'use client';

import { useEffect, useState } from 'react';

function getFileName(url: string) {
  try {
    const cleanUrl = url.split('?')[0];
    const last = cleanUrl.split('/').pop() || 'document.md';
    return decodeURIComponent(last);
  } catch {
    return 'document.md';
  }
}

export default function MarkdownFileViewer({ url }: { url: string }) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error(`加载失败 (${res.status})`);
        const buffer = await res.arrayBuffer();
        const decoded = new TextDecoder('utf-8').decode(buffer);
        if (!cancelled) setText(decoded);
      } catch (err: any) {
        if (!cancelled) setError(err?.message || '加载 Markdown 文件失败');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    if (url) load();
    return () => {
      cancelled = true;
    };
  }, [url]);

  const handleOpenUtf8 = () => {
    if (!text) return;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  };

  const handleDownload = () => {
    if (!text) return;
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = getFileName(url);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
  };

  return (
    <div style={{ width: '100%', minHeight: '60vh', background: '#0b0f18', border: '1px solid var(--border-subtle)', borderRadius: 12, overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.03)', flexWrap: 'wrap' }}>
        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Markdown 源文件预览</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button
            type="button"
            onClick={handleOpenUtf8}
            disabled={loading || !text}
            style={{
              background: 'transparent',
              border: 'none',
              padding: 0,
              fontSize: 12,
              color: loading || !text ? 'var(--text-dim)' : 'var(--cyan)',
              cursor: loading || !text ? 'not-allowed' : 'pointer',
            }}
          >
            新窗口打开（UTF-8）↗
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={loading || !text}
            style={{
              background: 'transparent',
              border: 'none',
              padding: 0,
              fontSize: 12,
              color: loading || !text ? 'var(--text-dim)' : 'var(--cyan)',
              cursor: loading || !text ? 'not-allowed' : 'pointer',
            }}
          >
            下载 .md
          </button>
        </div>
      </div>

      <div style={{ padding: 20, maxHeight: '65vh', overflow: 'auto' }}>
        {loading && (
          <div style={{ color: 'var(--text-dim)', fontSize: 14 }}>正在加载 Markdown 内容...</div>
        )}
        {!loading && error && (
          <div style={{ color: '#ff4444', fontSize: 14 }}>{error}</div>
        )}
        {!loading && !error && (
          <pre
            style={{
              margin: 0,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: 14,
              lineHeight: 1.75,
              color: 'var(--text-primary)',
            }}
          >
            {text || '文件内容为空'}
          </pre>
        )}
      </div>
    </div>
  );
}