'use client'

import { useEffect } from 'react'

export default function AdminMenuAutoClose() {
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return

      const link = target.closest('a')
      if (!link) return

      const aside = link.closest('aside')
      if (!aside) return

      const toggle = document.getElementById('mobile-menu-toggle') as HTMLInputElement | null
      if (toggle && toggle.checked) {
        toggle.checked = false
      }
    }

    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [])

  return null
}