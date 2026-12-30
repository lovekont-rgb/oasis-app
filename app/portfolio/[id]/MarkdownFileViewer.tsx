'use client';

import { useEffect, useState } from 'react';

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

  return (
    <div style={{ width: '100%', minHeight: '60vh', background: '#0b0f18', border: '1px solid var(--border-subtle)', borderRadius: 12, overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.03)' }}>
        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Markdown 源文件预览</span>
        <a href={url} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: 'var(--cyan)', textDecoration: 'none' }}>
          打开/下载原文件 ↗
        </a>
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