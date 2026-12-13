'use client'

import { useState, useEffect } from 'react'

export type ToastType = 'success' | 'error' | 'info' | 'warning'

export interface ToastMessage {
  id: string
  type: ToastType
  text: string
}

// 改用浏览器原生的事件广播，彻底避免 Next.js 的模块隔离问题
export const toast = {
  success: (text: string) => emit({ id: Date.now().toString(), type: 'success', text }),
  error: (text: string) => emit({ id: Date.now().toString(), type: 'error', text }),
  info: (text: string) => emit({ id: Date.now().toString(), type: 'info', text }),
  warning: (text: string) => emit({ id: Date.now().toString(), type: 'warning', text }),
}

function emit(toast: ToastMessage) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('oasis-toast', { detail: toast }))
  }
}

export function ToastProvider() {
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  useEffect(() => {
    const listener = (event: Event) => {
      const newToast = (event as CustomEvent).detail as ToastMessage
      setToasts((prev) => [...prev, newToast])
      
      // 3秒后自动移除
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== newToast.id))
      }, 3000)
    }

    window.addEventListener('oasis-toast', listener)
    return () => window.removeEventListener('oasis-toast', listener)
  }, [])

  return (
    <div style={{
      position: 'fixed', top: '80px', left: '50%', transform: 'translateX(-50%)',
      zIndex: 999999, display: 'flex', flexDirection: 'column', gap: '12px', pointerEvents: 'none'
    }}>
      {toasts.map((t) => {
        let icon = 'ℹ️'
        let color = 'var(--cyan)'
        let bg = 'rgba(0, 212, 255, 0.1)'
        
        if (t.type === 'success') { icon = '✓'; color = 'var(--green)'; bg = 'rgba(60, 220, 140, 0.1)' }
        if (t.type === 'error') { icon = '✕'; color = '#ff4444'; bg = 'rgba(255, 68, 68, 0.1)' }
        if (t.type === 'warning') { icon = '!'; color = 'var(--warn)'; bg = 'rgba(255, 180, 60, 0.1)' }

        return (
          <div
            key={t.id}
            style={{
              display: 'flex', alignItems: 'center', gap: '10px',
              padding: '12px 24px', borderRadius: '100px',
              background: 'rgba(10, 15, 28, 0.95)', backdropFilter: 'blur(10px)',
              border: `1px solid ${color}`, boxShadow: `0 0 20px ${bg}`,
              color: 'var(--text-primary)', fontSize: '14px', fontWeight: 'bold',
              animation: 'toastSlideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
              pointerEvents: 'auto'
            }}
          >
            <span style={{ color: color, fontSize: '16px' }}>{icon}</span>
            {t.text}
          </div>
        )
      })}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes toastSlideDown { 
          from { opacity: 0; transform: translateY(-20px) scale(0.9); } 
          to { opacity: 1; transform: translateY(0) scale(1); } 
        }
      `}} />
    </div>
  )
}