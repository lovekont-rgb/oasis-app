'use client'

import { useState, useEffect } from 'react'

// 定义提示的类型和数据结构
export type ToastType = 'success' | 'error' | 'info' | 'warning'
export interface ToastMessage {
  id: string
  type: ToastType
  text: string
}

// 简单的发布订阅模式，让你可以在任何地方调用 toast.xxx()
type ToastListener = (toast: ToastMessage) => void
let listeners: ToastListener[] = []

export const toast = {
  success: (text: string) => emit({ id: Date.now().toString(), type: 'success', text }),
  error: (text: string) => emit({ id: Date.now().toString(), type: 'error', text }),
  info: (text: string) => emit({ id: Date.now().toString(), type: 'info', text }),
  warning: (text: string) => emit({ id: Date.now().toString(), type: 'warning', text }),
}

function emit(toast: ToastMessage) {
  listeners.forEach(l => l(toast))
}

// 全局唯一的 Toast 渲染器，放在 Layout 里
export function ToastProvider() {
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  useEffect(() => {
    const listener: ToastListener = (newToast) => {
      setToasts((prev) => [...prev, newToast])
      // 3秒后自动移除该提示
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== newToast.id))
      }, 3000)
    }
    listeners.push(listener)
    return () => {
      listeners = listeners.filter(l => l !== listener)
    }
  }, [])

  return (
    <div style={{
      position: 'fixed', top: '80px', left: '50%', transform: 'translateX(-50%)',
      zIndex: 99999, display: 'flex', flexDirection: 'column', gap: '12px', pointerEvents: 'none'
    }}>
      {toasts.map((t) => {
        // 根据不同类型设置不同的图标和发光颜色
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
              padding: '10px 20px', borderRadius: '100px',
              background: 'rgba(10, 15, 28, 0.9)', backdropFilter: 'blur(10px)',
              border: `1px solid ${color}`, boxShadow: `0 0 20px ${bg}`,
              color: 'var(--text-primary)', fontSize: '14px', fontWeight: 'bold',
              animation: 'toastSlideDown 0.3s ease-out',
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
          from { opacity: 0; transform: translateY(-20px); } 
          to { opacity: 1; transform: translateY(0); } 
        }
      `}} />
    </div>
  )
}