'use client'

import { useState, useEffect } from 'react'

export default function CountUp({ value, duration = 2000 }: { value: number, duration?: number }) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    let startTimestamp: number | null = null

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp
      const progress = Math.min((timestamp - startTimestamp) / duration, 1)
      
      // 使用 easeOutExpo 缓动函数，让数字在结尾处缓慢停止
      const easeProgress = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress)
      
      setCount(Math.floor(easeProgress * value))
      
      if (progress < 1) {
        window.requestAnimationFrame(step)
      } else {
        setCount(value) // 确保最终停在精准值
      }
    }

    window.requestAnimationFrame(step)
  }, [value, duration])

  // 转成千分位格式（如 24,000）
  return <>{count.toLocaleString()}</>
}