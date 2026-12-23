'use client'

import { useState } from 'react'
import { toast } from '@/app/components/Toast'

export default function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      toast.success('已复制到剪贴板')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('复制失败，请手动选择复制')
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      style={{
        padding: '5px 12px',
        borderRadius: 6,
        border: copied ? '1px solid var(--green)' : '1px solid var(--cyan)',
        background: copied ? 'rgba(60,220,140,0.1)' : 'rgba(0,212,255,0.1)',
        color: copied ? 'var(--green)' : 'var(--cyan)',
        fontSize: 12,
        fontWeight: 700,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
      }}
    >
      {copied ? '已复制 ✓' : '复制提示词'}
    </button>
  )
}